import api from "../../api/api";
export async function reply(path, question, signal, show) {
  const { data } = await api.post(
    path + "/chat",
    { question },
    {
      adapter: "fetch",
      responseType: "stream",
      headers: { Accept: "application/x-ndjson" },
      timeout: 50000,
      signal,
    },
  );
  const reader = data.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "",
    text = "",
    frame;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) throw Error("Interrupted");
      buffer += chunk.value;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        const event = JSON.parse(line);
        if (event.error) throw Error("Interrupted");
        if (event.done && typeof event.answer === "string") return event.answer;
        if (event.delta) {
          text += event.delta;
          frame ??= requestAnimationFrame(() => {
            frame = undefined;
            if (!signal.aborted) show(text);
          });
        }
      }
    }
  } finally {
    cancelAnimationFrame(frame);
    await reader.cancel().catch(() => {});
  }
}
