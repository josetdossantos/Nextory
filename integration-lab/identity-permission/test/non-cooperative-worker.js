// Deliberately ignores stdin cancellation and AbortSignal; only OS termination stops it.
process.stdin.resume();
setInterval(() => {
  process.stdout.write("still-running\n");
}, 1000);
