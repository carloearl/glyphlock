import { useCallback, useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import {
  describeForgeError, normalizeRecipe, runForgeBatch, validateImageUrl, validateReferenceContents, validateReferenceFile,
} from './forgeGeneration';

const emptyProgress = { completed: 0, total: 0, succeeded: 0, failed: 0 };

export default function useForgeRender({ onResult } = {}) {
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState('idle');
  const [progress, setProgress] = useState(emptyProgress);
  const [images, setImages] = useState([]);
  const [failures, setFailures] = useState([]);
  const [error, setError] = useState(null);
  const [stopRequested, setStopRequested] = useState(false);
  const mounted = useRef(true);
  const activeRun = useRef(null);
  const uploads = useRef(new WeakMap());
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (activeRun.current) activeRun.current.stopped = true;
    };
  }, []);

  const stop = useCallback(() => {
    if (!activeRun.current) return;
    activeRun.current.stopped = true;
    if (mounted.current) setStopRequested(true);
  }, []);

  const generate = useCallback(async (input, reference = null) => {
    // A synchronous guard prevents a second click before React renders busy.
    if (activeRun.current || !mounted.current) return null;
    let recipe;
    let selectedReference;
    try {
      recipe = normalizeRecipe(input);
      if (reference) {
        validateReferenceFile(reference.file);
        if (!['inspiration', 'edit'].includes(reference.mode || 'inspiration')) {
          throw new Error('Choose inspiration or edit mode for the reference image.');
        }
        selectedReference = { file: reference.file, mode: reference.mode || 'inspiration' };
      }
    } catch (cause) {
      setError(describeForgeError(cause).message);
      setPhase('error');
      return null;
    }

    const run = { stopped: false };
    activeRun.current = run;
    // Retain this callback after unmount so a completed paid image is still
    // persisted, even when its tab has been closed while the provider works.
    const saveResult = onResultRef.current;
    const canUpdate = () => mounted.current && activeRun.current === run;
    setBusy(true);
    setStopRequested(false);
    setError(null);
    setFailures([]);
    setImages([]);
    setProgress({ completed: 0, total: recipe.batchCount, succeeded: 0, failed: 0 });
    setPhase(selectedReference ? 'uploading' : 'generating');

    let preparingReference = Boolean(selectedReference);
    try {
      let preparedReference = null;
      if (selectedReference) {
        let fileUri = uploads.current.get(selectedReference.file);
        if (!fileUri) {
          await validateReferenceContents(selectedReference.file);
          // Reading/decoding may finish after Stop or navigation. Never start
          // an upload or provider call for a run that ended during validation.
          if (!run.stopped) {
            const upload = await base44.integrations.Core.UploadPrivateFile({ file: selectedReference.file });
            if (typeof upload?.file_uri !== 'string' || !upload.file_uri.trim()) {
              throw new Error('The reference upload did not return a private file. Please try the upload again.');
            }
            fileUri = upload.file_uri;
            uploads.current.set(selectedReference.file, fileUri);
          }
        }
        if (!run.stopped) {
          // Refresh the short-lived permission for every run; never save it in
          // a recipe, gallery record or browser storage.
          const signed = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri, expires_in: 1800 });
          preparedReference = { url: validateImageUrl(signed?.signed_url), mode: selectedReference.mode };
        }
      }

      preparingReference = false;
      if (canUpdate() && !run.stopped) setPhase('generating');
      const result = await runForgeBatch(recipe, {
        reference: preparedReference,
        generateImage: request => base44.integrations.Core.GenerateImage(request),
        isStopped: () => run.stopped,
        onResult: async image => {
          // Keep the preview even when persistence reports a storage problem.
          if (canUpdate()) setImages(current => [...current, image]);
          await saveResult?.(image);
        },
        onProgress: next => { if (canUpdate()) setProgress(next); },
      });

      if (canUpdate()) {
        setFailures(result.failures);
        setPhase(result.terminal ? 'interrupted' : result.stopped ? 'stopped'
          : result.images.length && result.completed === result.total ? 'complete' : 'error');
        if (result.saveWarnings.length) setError(result.saveWarnings[0].message);
        else if ((result.terminal || !result.images.length) && result.failures.length) setError(result.failures.at(-1).message);
      }
      return result;
    } catch (cause) {
      const info = describeForgeError(cause);
      if (canUpdate()) {
        setError(preparingReference
          ? `Reference preparation failed: ${info.message}` : info.message);
        setPhase('error');
      }
      return null;
    } finally {
      if (canUpdate()) setBusy(false);
      if (activeRun.current === run) activeRun.current = null;
    }
  }, []);

  return { generate, stop, busy, phase, progress, images, failures, error, stopRequested };
}
