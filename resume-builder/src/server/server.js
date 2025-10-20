// server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch'); // or axios
const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;
const OPENAI_KEY = process.env.OPENAI_API_KEY || null;

// Simple health
app.get('/api/ping', (req, res) => res.json({ ok: true }));

// Suggest endpoint. If OPENAI_API_KEY provided, it will call OpenAI completion (simple example).
app.post('/api/suggest', async (req, res) => {
  const { title = "", industryHint = "", resumeData = {} } = req.body || {};
  try {
    if (OPENAI_KEY) {
      // Example: call OpenAI (replace with real API usage per your account)
      const prompt = `Generate 6 concise resume bullet points and 6 skills for this job title: "${title}". Resume data: ${JSON.stringify(resumeData)}\nBullets:\n1.`;
      const r = await fetch("https://api.openai.com/v1/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${OPENAI_KEY}` },
        body: JSON.stringify({
          model: "text-davinci-003",
          prompt,
          max_tokens: 250,
          temperature: 0.6,
          n: 1
        })
      });
      const data = await r.json();
      const text = data.choices?.[0]?.text || "";
      // Very naive parsing — production code should be robust.
      const bullets = text.split("\n").map(s => s.replace(/^\d+\.\s*/, "").trim()).filter(Boolean).slice(0,6);
      const skills = bullets.slice(0,3).map(b => b.split(" ").slice(0,3).join(" "));
      return res.json({ bullets, skills, achievements: [] });
    }
    // Mock fallback
    const bullets = [
      `Led ${title || "team"} projects and improved outcomes`,
      `Delivered measurable results through process improvements`,
      `Collaborated cross-functionally to meet goals`,
      `Implemented new tooling that increased efficiency`,
      `Owned delivery and stakeholder communication`,
      `Mentored junior team members`
    ];
    const skills = ["Communication", "Project Management", "Problem Solving", "Teamwork", "JS/React", "Product"];
    return res.json({ bullets, skills, achievements: [] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "suggest-failed" });
  }
});

// ATS checker (mock)
app.post('/api/ats-check', (req, res) => {
  const resume = req.body.resume || {};
  // Very basic checks
  const issues = [];
  if (!resume.name) issues.push("Missing name");
  if (!resume.title) issues.push("Missing job title");
  if ((resume.skills || "").length < 10) issues.push("Few skills listed");
  // Mock score
  const score = Math.max(30, 100 - issues.length * 20);
  res.json({ score, issues });
});

// Job matching (mock)
app.post('/api/job-match', (req, res) => {
  const sampleJobs = [
    { title: "Frontend Developer", company: "Acme", url: "https://example.com/job/1" },
    { title: "Product Engineer", company: "XCorp", url: "https://example.com/job/2" },
    { title: "Full Stack Developer", company: "DevShop", url: "https://example.com/job/3" }
  ];
  res.json({ jobs: sampleJobs });
});

// Cover letter (uses AI if available)
app.post('/api/cover-letter', async (req, res) => {
  const { resume = {}, jobDescription = "" } = req.body || {};
  if (OPENAI_KEY) {
    try {
      const prompt = `Write a concise cover letter (1-2 paragraphs) for a candidate named ${resume.name || "Candidate"} applying as ${resume.title || "a role"}. Job description: ${jobDescription}`;
      const r = await fetch("https://api.openai.com/v1/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${OPENAI_KEY}` },
        body: JSON.stringify({
          model: "text-davinci-003",
          prompt,
          max_tokens: 300,
          temperature: 0.6
        })
      });
      const data = await r.json();
      const cover = data.choices?.[0]?.text?.trim() || "Generated cover letter.";
      return res.json({ cover });
    } catch (err) {
      console.error(err);
    }
  }
  // fallback mock
  const cover = `Hi,\n\nI'm ${resume.name || "a candidate"} and I'm excited to apply for the ${resume.title || "role"}. I have experience in ${resume.skills || "relevant skills"} and a proven record of delivering value. I look forward to discussing how I can help your team.`;
  res.json({ cover });
});

// LinkedIn import (mock; real flow requires OAuth)
app.get('/api/linkedin/import', (req, res) => {
  // In production implement OAuth & fetch profile + positions
  const mock = {
    name: "Mock Person",
    title: "Frontend Developer",
    summary: "Experienced frontender building web apps",
    skills: ["React", "JavaScript", "CSS"],
    experience: [{ company: "MockCo", role: "Frontend Dev", years: "2019-2023" }],
    education: [{ school: "Mock University", degree: "BSc Computer Science", year: "2018" }]
  };
  res.json(mock);
});

// Cloud sync (mock)
app.post('/api/cloud/sync', (req, res) => {
  // In production you'd store file to Drive/Dropbox
  res.json({ status: "ok", details: "Simulated upload (no external cloud configured)" });
});

app.listen(PORT, () => {
  console.log(`API server running on port ${PORT}`);
});
