const express = require("express");
const db = require("better-sqlite3")("./notes.db");
const OpenAI = require("openai");
const app = express();
app.use(express.json());
db.exec("create table if not exists notes (id integer primary key, owner text, body text)");
app.get("/notes/:owner", (req, res) => res.json(db.prepare("select * from notes where owner = ?").all(req.params.owner)));
app.post("/summarize", async (req, res) => {
  const out = await new OpenAI().chat.completions.create({ model: "gpt-4o", messages: [{ role: "user", content: req.body.text }] });
  res.json(out.choices[0].message);
});
app.listen(3000);
