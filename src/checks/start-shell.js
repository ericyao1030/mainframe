// Loaded only when asked, so a broken `node-pty` fails one check instead of stopping the app from opening.
export async function startShell(file, args, options) {
  const { spawn } = await import('node-pty');
  return spawn(file, args, options);
}
