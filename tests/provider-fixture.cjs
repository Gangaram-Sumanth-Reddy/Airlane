// Loaded only by the isolated integration test child process.
const original = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = typeof input === "string" ? input : input.url || String(input);
  if (url === "https://api.resend.com/emails")
    return original(process.env.TEST_PROVIDER_URL + "/emails", init);
  if (
    new URL(url).hostname !== "127.0.0.1" &&
    new URL(url).hostname !== "localhost"
  )
    throw Error("External traffic disabled during integration tests.");
  return original(input, init);
};
