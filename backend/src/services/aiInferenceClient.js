const ApiError = require("../errors/ApiError");

async function postJson(url, body, timeoutMs) {
  const abortController = new AbortController();
  const timeout = setTimeout(() => abortController.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body),
      signal: abortController.signal
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new ApiError(response.status, payload.detail || "AI inference request failed");
    }

    return payload;
  } finally {
    clearTimeout(timeout);
  }
}

function createAiInferenceClient(options = {}) {
  const baseUrl = "http://127.0.0.1:8000";
  const timeoutMs = Number(options.timeoutMs || process.env.AI_SERVICE_TIMEOUT_MS || 15000);

  return {
    async tagImage({ imageUrl }) {
      const payload = await postJson(`${baseUrl}/api/ai/tag-image`, { imageUrl }, timeoutMs);

      return {
        modelName: payload.modelName,
        tags: Array.isArray(payload.tags)
          ? payload.tags.map((tag) => ({
              tagName: tag.tagName,
              confidence: Number(tag.confidence)
            }))
          : []
      };
    },

    async extractFace({ imageUrl }) {
      const payload = await postJson(`${baseUrl}/api/ai/extract-face`, { imageUrl }, timeoutMs);

      return {
        modelName: payload.modelName,
        faceCount: Number(payload.faceCount),
        embedding: payload.embedding
      };
    }
  };
}

module.exports = {
  createAiInferenceClient
};
