// Object identity distinguishes two requests even when their text is identical.
export const visualDraft = (text = '') => ({text});

export async function sendVisualDraft(submitted, send, update) {
  await send();
  update(current => current === submitted ? visualDraft() : current);
}
