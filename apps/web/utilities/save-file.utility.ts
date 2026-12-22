/** Saves a file that was fetched with the session's token, which a plain link could not send. */
export function saveAs(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // The browser may still read the URL after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
