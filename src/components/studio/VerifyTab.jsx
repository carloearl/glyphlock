import React, { useState, useEffect, useRef, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Search, CheckCircle2, AlertTriangle, Info, Copy, Upload, ExternalLink } from "lucide-react";
import { useStudio } from "./state/StudioContext";
import { selectFinalizeResult } from "./state/selectors";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function fileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = typeof reader.result === 'string' ? reader.result : '';
      const comma = value.indexOf(',');
      if (comma < 0) reject(new Error('The selected file could not be read.'));
      else resolve(value.slice(comma + 1));
    };
    reader.onerror = () => reject(new Error('The selected file could not be read.'));
    reader.onabort = () => reject(new Error('File reading was cancelled.'));
    reader.readAsDataURL(file);
  });
}

function displayDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unavailable' : date.toLocaleString();
}

function safeHotspotLink(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, window.location.href);
    return ['https:', 'http:', 'mailto:', 'tel:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export default function VerifyTab() {
  const { state, dispatch } = useStudio();
  const finalizeResult = selectFinalizeResult(state);
  const [logId, setLogId] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestRef = useRef(0);
  const mountedRef = useRef(true);
  const fileInputRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestRef.current += 1;
    };
  }, []);

  const invalidateSelection = useCallback(() => {
    requestRef.current += 1;
    setResult(null);
    setError('');
    setLoading(false);
    dispatch({ type: 'VERIFY_ERROR', error: null });
  }, [dispatch]);

  const handleVerify = useCallback(async (id, file = null) => {
    const trimmedId = id.trim();
    if (!trimmedId) return;
    const requestId = ++requestRef.current;
    const isCurrent = () => mountedRef.current && requestId === requestRef.current;
    setLoading(true);
    setError('');
    setResult(null);
    dispatch({ type: 'VERIFY_START', logId: trimmedId });

    try {
      if (file && (file.size === 0 || file.size > MAX_IMAGE_BYTES)) {
        throw new Error('Choose a non-empty image file no larger than 10 MB.');
      }
      const payload = { logId: trimmedId };
      if (file) payload.imageBase64 = await fileAsBase64(file);
      if (!isCurrent()) return;
      const response = await base44.functions.invoke('getImageHashLog', payload);
      if (!isCurrent()) return;
      const data = response?.data;
      if (!data?.success || !data.log) {
        throw new Error(data?.error || 'The hash record could not be loaded.');
      }

      // A legacy backend lookup must never become a positive verification result.
      const checked = data.verification;
      const recognized = checked?.scope === 'submitted_file_bytes'
        && ['match', 'mismatch', 'unverifiable'].includes(checked.status)
        && (checked.status !== 'match' || (file && checked.verified === true));
      const verification = recognized ? checked : {
        status: 'unverifiable',
        verified: false,
        reason: 'NO_VERIFICATION_RESULT',
        scope: 'submitted_file_bytes',
      };
      const nextResult = {
        ...data.log,
        hotspotsSnapshot: Array.isArray(data.log.hotspotsSnapshot) ? data.log.hotspotsSnapshot : [],
        verification,
        submittedFileName: file?.name || null,
      };
      setResult(nextResult);
      dispatch({ type: 'VERIFY_SUCCESS', result: nextResult });
    } catch (failure) {
      if (!isCurrent()) return;
      const message = failure?.message || 'The file could not be checked.';
      setError(message);
      dispatch({ type: 'VERIFY_ERROR', error: message });
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [dispatch]);

  useEffect(() => {
    let cancelled = false;
    base44.entities.ImageHashLog.list('-created_date', 10)
      .then((logs) => { if (!cancelled) setRecentLogs(Array.isArray(logs) ? logs : []); })
      .catch(() => { if (!cancelled) setRecentLogs([]); });
    return () => { cancelled = true; };
  }, [finalizeResult.logId]);

  useEffect(() => {
    if (!finalizeResult.logId) return;
    invalidateSelection();
    setLogId(finalizeResult.logId);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    handleVerify(finalizeResult.logId);
  }, [finalizeResult.logId, handleVerify, invalidateSelection]);

  const selectFile = (event) => {
    invalidateSelection();
    const file = event.target.files?.[0] || null;
    if (file && (file.size === 0 || file.size > MAX_IMAGE_BYTES)) {
      setSelectedFile(null);
      event.target.value = '';
      setError('Choose a non-empty image file no larger than 10 MB.');
      return;
    }
    setSelectedFile(file);
  };

  const copyToClipboard = (value) => {
    if (value) navigator.clipboard.writeText(value).catch(() => setError('The hash could not be copied.'));
  };

  const status = result?.verification?.status || 'unverifiable';
  const statusTitle = status === 'match' ? 'File matches the stored hash'
    : status === 'mismatch' ? 'File differs from the stored hash'
      : 'File not verified';
  const statusClass = status === 'match' ? 'text-emerald-400'
    : status === 'mismatch' ? 'text-amber-400' : 'text-slate-300';
  const StatusIcon = status === 'match' ? CheckCircle2 : status === 'mismatch' ? AlertTriangle : Info;
  const reason = result?.verification?.reason;
  const statusDetail = status === 'match'
    ? 'The submitted file has the same SHA-256 digest as this stored record.'
    : status === 'mismatch'
      ? 'The submitted bytes differ. Editing or re-saving an image can also cause a mismatch.'
      : reason === 'NO_FILE_SUBMITTED'
        ? 'The stored record was loaded. Select a file to check its bytes.'
        : reason === 'STORED_FILE_HASH_UNAVAILABLE'
          ? 'This record does not contain a usable SHA-256 file hash.'
          : 'No file verification result was returned.';

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <Card className="glass-royal border-cyan-500/30">
        <CardHeader>
          <CardTitle className="text-white text-xl">Image File Verification</CardTitle>
          <p className="text-sm text-white/70">
            Choose a stored hash record and an image file. This checks the selected file against that record.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="logId" className="text-white/80">Log ID</Label>
            <Input id="logId" value={logId} maxLength={200}
              onChange={(event) => { invalidateSelection(); setLogId(event.target.value); }}
              placeholder="Enter a hash log ID" className="mt-1 text-white border-purple-500/30" />
          </div>
          <div>
            <Label htmlFor="verification-file" className="text-white/80 flex items-center gap-2">
              <Upload className="w-4 h-4" /> Image file to check
            </Label>
            <Input ref={fileInputRef} id="verification-file" type="file" accept="image/*"
              onChange={selectFile} className="mt-2 text-white border-purple-500/30" />
            <p className="text-xs text-white/60 mt-2">
              Maximum 10 MB. The selected file is sent for hashing and is not saved by this endpoint.
            </p>
          </div>
          <Button onClick={() => handleVerify(logId, selectedFile)} disabled={loading || !logId.trim()}
            className="bg-cyan-500 hover:bg-cyan-400 text-black font-bold">
            <Search className="w-4 h-4 mr-2" />
            {loading ? 'Checking...' : selectedFile ? 'Verify Selected File' : 'Load Stored Record'}
          </Button>
          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        </CardContent>
      </Card>

      {result && (
        <Card className="glass-royal border-slate-500/30">
          <CardHeader>
            <CardTitle className={['flex items-center gap-2 text-xl', statusClass].join(' ')} aria-live="polite">
              <StatusIcon className="w-6 h-6" /> {statusTitle}
            </CardTitle>
            <p className="text-sm text-white/80">{statusDetail}</p>
            {result.submittedFileName && <p className="text-xs text-white/60">Selected file: {result.submittedFileName}</p>}
            <p className="text-xs text-white/60">
              Scope: file bytes against a stored SHA-256 record. Publisher identity, origin, and hotspots are not verified by this check.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              ['Stored file hash', result.imageFileHash],
              ['Submitted file hash', result.verification.actualHash],
              ['Stored record hash', result.hash],
            ].map(([label, value]) => (
              <div key={label} className="p-4 bg-black/30 rounded-lg border border-purple-500/20">
                <Label className="text-white/70 text-sm">{label}</Label>
                <div className="flex items-center gap-2 mt-2">
                  <code className="text-white text-xs font-mono flex-1 break-all">{value || 'Unavailable'}</code>
                  {value && <Button size="icon" variant="ghost" onClick={() => copyToClipboard(value)}
                    aria-label={'Copy ' + label.toLowerCase()} className="text-cyan-400">
                    <Copy className="w-4 h-4" />
                  </Button>}
                </div>
              </div>
            ))}
            <div className="grid md:grid-cols-3 gap-4 text-sm">
              <div><Label className="text-white/60">Created At</Label><p className="text-white mt-1">{displayDate(result.createdAt)}</p></div>
              <div><Label className="text-white/60">Image ID</Label><p className="text-white mt-1 break-all">{result.imageId}</p></div>
              <div><Label className="text-white/60">Recorded Hotspots</Label><p className="text-white mt-1">{result.snapshotAvailable === false ? 'Unavailable' : result.hotspotsSnapshot.length}</p></div>
            </div>
            {result.imageUrl && (
              <div>
                <Label className="text-white/80">Registered Image Preview</Label>
                <p className="text-xs text-white/60 mt-1">This preview uses the registered URL. The file check above applies to your selected file.</p>
                <img src={result.imageUrl} alt={result.imageName || 'Registered image'}
                  className="w-full max-w-2xl rounded-lg border border-slate-500/30 mt-3" />
              </div>
            )}
            {result.hotspotsSnapshot.length > 0 && (
              <div>
                <Label className="text-white/80">Recorded Hotspot Details</Label>
                <p className="text-xs text-white/60 mt-1">These details come from the stored snapshot and are not validated by the file check.</p>
                <div className="space-y-2 mt-3">
                  {result.hotspotsSnapshot.map((value, index) => {
                    const hotspot = value && typeof value === 'object' ? value : {};
                    const actionType = typeof hotspot.actionType === 'string' ? hotspot.actionType : 'none';
                    const actionValue = typeof hotspot.actionValue === 'string' ? hotspot.actionValue : '';
                    const href = ['link', 'redirect'].includes(actionType) ? safeHotspotLink(actionValue) : null;
                    return (
                      <div key={index} className="p-4 bg-black/40 rounded-lg border border-purple-500/30">
                        <h4 className="font-semibold text-white">{typeof hotspot.label === 'string' ? hotspot.label : 'Region ' + (index + 1)}</h4>
                        {typeof hotspot.description === 'string' && hotspot.description && <p className="text-sm text-white/70 mt-1">{hotspot.description}</p>}
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <span className="text-xs px-2 py-1 rounded bg-purple-500/20 text-purple-400">{actionType}</span>
                          {href && (
                            <a href={href} target={actionType === 'link' ? '_blank' : '_self'}
                              rel={actionType === 'link' ? 'noopener noreferrer' : undefined}
                              className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1">
                              <ExternalLink className="w-3 h-3" />{actionType === 'link' ? 'Open Link' : 'Navigate'}
                            </a>
                          )}
                          {actionValue && actionType !== 'none' && <code className="text-xs text-white/60 break-all">{actionValue}</code>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card className="glass-royal border-purple-500/30">
        <CardHeader><CardTitle className="text-white text-xl">Recent Hash Records</CardTitle></CardHeader>
        <CardContent>
          {recentLogs.length === 0 ? <p className="text-white/50 py-4">No accessible hash records found.</p> : (
            <div className="space-y-2">
              {recentLogs.map((log) => (
                <button key={log.id} type="button" className="w-full text-left p-4 rounded-lg border border-purple-500/30 bg-purple-900/20 hover:border-cyan-500/50"
                  onClick={() => { invalidateSelection(); setLogId(log.id); handleVerify(log.id, selectedFile); }}>
                  <code className="text-cyan-400 text-sm">{typeof log.hash === 'string' ? log.hash.slice(0, 16) + '...' : 'Hash unavailable'}</code>
                  <p className="text-white/60 text-xs mt-1">{displayDate(log.created_date)}</p>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
