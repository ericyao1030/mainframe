// A slow network drive may never answer, so stop waiting when time runs out.
export async function waitUnlessAborted(start, signal) {
  signal.throwIfAborted();
  let stop;
  const aborted = new Promise((resolve, reject) => {
    stop = () => reject(signal.reason);
    signal.addEventListener('abort', stop);
  });
  try {
    return await Promise.race([aborted, start()]);
  } finally {
    signal.removeEventListener('abort', stop);
  }
}
