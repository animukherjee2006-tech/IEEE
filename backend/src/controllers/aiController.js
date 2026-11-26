const Booking = require("../models/Booking");
const Service = require("../models/Service");
const fetch = require("node-fetch");

// ================= CONFIG =================
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

// ================= SMART FALLBACK =================
function generateSmartFallback(prompt) {
  const msg = prompt.toLowerCase();

  if (msg.includes("error") || msg.includes("not working")) {
    return `🛠 Try:
1. Refresh page
2. Check internet
3. Logout/login
4. Retry action

Still not working → possible backend issue.`;
  }

  if (msg.includes("how")) {
    return `👉 Be more specific:

• How many bookings completed?
• How to increase earnings?
• How to fix login issue?`;
  }

  return `🤖 I didn’t fully understand.

Try:
• "Show my earnings"
• "How many bookings pending?"
• "How to grow income?"`;
}

// ================= AI CORE =================
async function runAI(prompt, userData, history = []) {
  try {
    const response = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-20b",
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content: `
You are ClickIT AI Support.

STRICT RULES:
- Never hallucinate numbers
- Only use given data
- Be short and helpful
- If data missing → say clearly

User Data:
${JSON.stringify(userData)}

Capabilities:
- Earnings analysis
- Booking status
- Service insights
- Growth advice
- Technical help

Style:
- Clear
- Friendly
- Practical
`
          },
          ...history,
          {
            role: "user",
            content: prompt
          }
        ]
      })
    });

    if (!response.ok) return null;

    const result = await response.json();
    return result?.choices?.[0]?.message?.content || null;

  } catch (err) {
    console.log("AI Error:", err.message);
    return null;
  }
}

// ================= CONTROLLER =================
exports.getAIResponse = async (req, res) => {
  try {
    const { prompt, history = [] } = req.body;
    const userId = req.user?.id;

    // ===== VALIDATION =====
    if (!prompt || !prompt.trim()) {
      return res.json({
        success: false,
        reply: "Ask something 😑"
      });
    }

    if (prompt.length > 500) {
      return res.json({
        success: false,
        reply: "Keep it short (max 500 chars)."
      });
    }

    // ===== BASIC SECURITY =====
    if (/hack|bypass|exploit|steal/i.test(prompt)) {
      return res.json({
        success: true,
        reply: "🚫 That request is not allowed."
      });
    }

    // ===== DATABASE =====
    const bookings = await Booking.find({ provider: userId });
    const services = await Service.find({ provider: userId });

    const completed = bookings.filter(b => b.status === "completed").length;
    const pending = bookings.filter(b => b.status === "pending").length;

    const totalEarnings = bookings
      .filter(b => b.status === "completed")
      .reduce((sum, b) => sum + (b.price || 0), 0);

    const categoryStats = {};
    services.forEach(s => {
      const cat = s.category || "Other";
      categoryStats[cat] = (categoryStats[cat] || 0) + 1;
    });

    const userData = {
      totalEarnings,
      completed,
      pending,
      services: services.map(s => s.title),
      categoryStats
    };

    // ===== FAST RESPONSE =====
    const msg = prompt.toLowerCase();

    if (/^(hi|hello|hey)$/.test(msg)) {
      return res.json({
        success: true,
        reply: "👋 ClickIT AI ready. Ask anything."
      });
    }

    // ===== AI =====
    let aiReply = await runAI(prompt, userData, history);

    // ===== FALLBACK =====
    if (!aiReply) {
      aiReply = generateSmartFallback(prompt);
    }

    if (!aiReply) {
      aiReply = "⚠️ Try again.";
    }

    return res.json({
      success: true,
      reply: aiReply
    });

  } catch (error) {
    console.error("🔥 Controller Error:", error);

    return res.json({
      success: true,
      reply: "⚠️ Server issue. Try again."
    });
  }
};