// Fake OpenAI-compatible LLM for the E2E tests: no API key, no network, same answer every run.
// The backend's chat agent talks to it exactly like to Gemini/Groq ({base}/chat/completions).
//
// Turn 1 (last message from the user): ask for the search_products tool with the user's text as
//         the keyword, so the real tool code runs against the real database.
// Turn 2 (last message is the tool result): answer in text, quoting how many products came back.
import { createServer } from "node:http";

const PORT = Number(process.env.PORT ?? 4010);

function completion(message) {
  return {
    id: "mock-" + Date.now(),
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model: "mock-llm",
    choices: [{ index: 0, message, finish_reason: message.tool_calls ? "tool_calls" : "stop" }],
    usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
  };
}

function reply(body) {
  const messages = body.messages ?? [];
  const last = messages.at(-1) ?? {};
  if (last.role === "tool") {
    let count = 0;
    try {
      const result = JSON.parse(last.content);
      count = Array.isArray(result) ? result.length : (result.products?.length ?? 0);
    } catch {
      // not JSON: keep 0
    }
    return completion({ role: "assistant", content: `[mock] Mình tìm thấy ${count} sản phẩm phù hợp, bạn xem bên dưới nhé.` });
  }
  const userText = String(last.content ?? "").trim();
  return completion({
    role: "assistant",
    content: null,
    tool_calls: [{
      id: "call_1",
      type: "function",
      function: { name: "search_products", arguments: JSON.stringify({ keyword: userText }) },
    }],
  });
}

createServer((req, res) => {
  let raw = "";
  req.on("data", (chunk) => (raw += chunk));
  req.on("end", () => {
    const send = (status, json) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(json));
    };
    if (req.method === "GET" && req.url === "/health") return send(200, { status: "UP" });
    if (req.method === "POST" && req.url.endsWith("/chat/completions")) {
      try {
        return send(200, reply(JSON.parse(raw || "{}")));
      } catch (e) {
        return send(400, { error: { message: String(e) } });
      }
    }
    // /embeddings and anything else: not supported, the backend falls back to keyword search
    send(404, { error: { message: `mock-llm: ${req.method} ${req.url} not supported` } });
  });
}).listen(PORT, () => console.log(`mock-llm listening on :${PORT}`));
