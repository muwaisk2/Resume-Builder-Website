// App.jsx
import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FiMenu, FiSave, FiHome, FiCheckCircle, FiAlertTriangle, FiTrash2, FiZap, FiUpload } from "react-icons/fi";
import { jsPDF } from "jspdf";
import "./App.css";

/* ---------- Storage keys ---------- */
const USERS_KEY = "rb_users_v3";
const CURRENT_USER_KEY = "rb_current_user_v3";
const USER_RESUMES_PREFIX = "rb_user_resumes_v3";
const INTEGRATIONS_KEY = "rb_integrations_v5";

/* ---------- Local JSON storage helpers ---------- */
function loadJSON(key, fallback) {
  try {
    const x = localStorage.getItem(key);
    return x ? JSON.parse(x) : fallback;
  } catch {
    return fallback;
  }
}
function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

/* ---------- API call helpers (mocked for client-side) ---------- */
// NOTE: These are mock functions. In a real app, they'd make network calls.
async function callGemini(geminiKey, prompt, model = "models/text-bison-001") {
  if (!geminiKey) throw new Error("No Gemini key provided");
  return new Promise(resolve => setTimeout(() => resolve({
    bullets: ["Architected and deployed scalable cloud infrastructure, resulting in 20% cost savings.", "Mentored a team of 5 junior developers, improving project delivery time by 15%.", "Led product feature delivery from concept to launch."],
    skills: ["React", "TypeScript", "AWS", "Agile", "Communication"],
    summary: "Highly experienced Software Architect and Team Lead with a proven track record of delivering high-impact, scalable solutions across various technologies."
  }), 1500));
}
async function callOpenAI(openaiKey, prompt, model = "gpt-4o-mini") {
  if (!openaiKey) throw new Error("No OpenAI key provided");
  return new Promise(resolve => setTimeout(() => resolve({
    bullets: ["Designed scalable applications to handle peak loads.", "Collaborated with cross-functional teams to meet aggressive deadlines.", "Implemented complex UI/UX features based on user feedback."],
    skills: ["JavaScript", "CSS3", "HTML5", "UI/UX", "Problem Solving"],
    summary: "Professional developer with extensive experience in front-end development, specializing in building responsive and performance-driven web interfaces."
  }), 1500));
}
// MOCK LINKEDIN IMPORT
async function mockLinkedInImport(username) {
    if (!username) throw new Error("No LinkedIn username provided");
    return new Promise(resolve => setTimeout(() => resolve({
        name: "Mocked User Data",
        title: "Senior Product Manager",
        summary: "Successfully imported profile data from LinkedIn.",
        experience: [{ company: "TechCorp", role: "Sr. PM", years: "2020-Present" }],
        education: [{ school: "State University", degree: "MBA", year: "2018" }],
        skills: "Product Strategy, Market Analysis, Cross-functional Leadership"
    }), 1500));
}

/* ---------- Resume template ---------- */
function makeEmptyResume() {
  return {
    id: Date.now(),
    title: "New Resume",
    layout: "modern", // Default layout
    versions: [],
    branding: { logoDataUrl: "", portfolio: "" },
    sectionsOrder: ["hero", "summary", "experience", "education", "skills"],
    data: {
      name: "",
      title: "",
      summary: "",
      experience: [{ company: "", role: "", years: "" }],
      education: [{ school: "", degree: "", year: "" }],
      skills: ""
    },
    createdAt: Date.now(),
    updatedAt: Date.now(),
    analytics: null,
    atsReport: null,
    jobMatches: null
  };
}

/* ---------- Blob download helper ---------- */
function downloadBlob(filename, content, mime = "text/plain") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// -------------------------------------------------------------
// --- NEW ALERT SYSTEM ---
// -------------------------------------------------------------

function useAlert() {
  const [alert, setAlert] = useState(null);
  const timerRef = useRef(null);

  const showAlert = useCallback((message, type = "success", duration = 4000) => {
    // Clear any existing timer
    if (timerRef.current) clearTimeout(timerRef.current);
    
    // Set the new alert
    setAlert({ message, type });

    // Set a timer to dismiss the alert automatically
    timerRef.current = setTimeout(() => {
      setAlert(null);
    }, duration);
  }, []);

  return { alert, showAlert, dismissAlert: () => setAlert(null) };
}

function AppAlert({ alert }) {
  if (!alert) return null;

  const Icon = alert.type === 'success' ? FiCheckCircle : FiAlertTriangle;

  // We use Framer Motion's AnimatePresence to handle the exit animation
  return (
    <AnimatePresence>
      {alert && (
        <motion.div
          key="app-alert"
          className={`app-alert ${alert.type}`}
          // We set initial/exit properties to ensure clean unmount with Framer Motion
          initial={{ opacity: 0, y: -100 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -100 }}
          transition={{ duration: 0.4, ease: "easeInOut" }}
        >
          <Icon size={20} />
          {alert.message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// -------------------------------------------------------------
// -------------------------------------------------------------


/* ---------- AUTH COMPONENT ---------- */
function Auth({ onLogin, showAlert }) {
  const [mode, setMode] = useState("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => setError(""), [mode]);

  function getUsers() {
    return loadJSON(USERS_KEY, []);
  }
  function saveUsers(users) {
    saveJSON(USERS_KEY, users);
  }

  function signUp() {
    if (!name || !email || !password) return setError("Complete all fields");
    const users = getUsers();
    if (users.find(u => u.email === email)) return setError("Email exists");
    const newUser = { id: Date.now(), name, email, password };
    users.push(newUser);
    saveUsers(users);
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify({ id: newUser.id, name: newUser.name, email: newUser.email }));
    showAlert(`Welcome, ${newUser.name}! Account created.`, "success");
    onLogin({ id: newUser.id, name: newUser.name, email: newUser.email });
  }

  function signIn() {
    const users = getUsers();
    const found = users.find(u => u.email === email && u.password === password);
    if (!found) {
      setError("Invalid credentials");
      showAlert("Invalid email or password.", "error");
      return;
    }
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify({ id: found.id, name: found.name, email: found.email }));
    showAlert(`Welcome back, ${found.name}!`, "success");
    onLogin({ id: found.id, name: found.name, email: found.email });
  }

  return (
    <div className="auth-wrap">
      <motion.div className="auth-card" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="big-title">Resume Builder</h1>
        <div className="mode-switch">
          <button className={mode === "signin" ? "active" : ""} onClick={() => setMode("signin")}>Sign in</button>
          <button className={mode === "signup" ? "active" : ""} onClick={() => setMode("signup")}>Create account</button>
        </div>
        {mode === "signup" && <input className="input" placeholder="Full name" value={name} onChange={e => setName(e.target.value)} />}
        <input className="input" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
        <input className="input" type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
        {error && <div className="error">{error}</div>}
        <button className="btn primary" onClick={mode === "signin" ? signIn : signUp}>
          {mode === "signin" ? "Sign in" : "Create account"}
        </button>
      </motion.div>
    </div>
  );
}

/* ---------- MAIN APP ---------- */
export default function App() {
  const { alert, showAlert } = useAlert();
  const [user, setUser] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem("rb_theme") || "dark");

  useEffect(() => {
    const stored = localStorage.getItem(CURRENT_USER_KEY);
    if (stored) setUser(JSON.parse(stored));
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("rb_theme", theme);
  }, [theme]);

  function logout() {
    localStorage.removeItem(CURRENT_USER_KEY);
    setUser(null);
    showAlert("You have been successfully logged out.", "success");
  }

  function toggleTheme() {
    setTheme(prev => (prev === "dark" ? "light" : "dark"));
    showAlert(`Switched to ${theme === "dark" ? "Light Mode 🌞" : "Dark Mode 🌙"}`, "success");
  }

  return (
    <>
      <AppAlert alert={alert} />
      {user ? (
        <Dashboard user={user} onLogout={logout} theme={theme} toggleTheme={toggleTheme} showAlert={showAlert} />
      ) : (
        <Auth onLogin={setUser} showAlert={showAlert} />
      )}
    </>
  );
}

/* ---------- DASHBOARD ---------- */
function Dashboard({ user, onLogout, theme, toggleTheme, showAlert }) {
  const storageKey = USER_RESUMES_PREFIX + user.id;
  const [resumes, setResumes] = useState(loadJSON(storageKey, []));
  const [selected, setSelected] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showIntegrations, setShowIntegrations] = useState(false); // Controls the Integrations Panel
  const [integrations, setIntegrations] = useState(loadJSON(INTEGRATIONS_KEY, {}));
  const [aiLoading, setAiLoading] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => { saveJSON(storageKey, resumes); }, [resumes, storageKey]);
  useEffect(() => { saveJSON(INTEGRATIONS_KEY, integrations); }, [integrations]);

  /* ---------- Resume CRUD ---------- */
  function createResume() {
    const r = makeEmptyResume();
    r.title = `New Resume ${resumes.length + 1}`;
    setResumes(prev => [r, ...prev]);
    setSelected(r); // Open the editor for the new resume
    setShowIntegrations(false); // Close other views
    setMenuOpen(false);
    showAlert("New resume created!", "success");
  }
  function openResume(resume) {
    setSelected(JSON.parse(JSON.stringify(resume)));
    setShowIntegrations(false); // Close other views
  }
  function saveSelected() {
    if (!selected) return;
    selected.updatedAt = Date.now();
    setResumes(prev => {
      const found = prev.find(r => r.id === selected.id);
      if (found) return prev.map(r => r.id === selected.id ? selected : r);
      // This handles the case where a new resume was created but not yet saved
      return [selected, ...prev]; 
    });
    showAlert("Resume saved locally!", "success");
  }
  
  // MODIFIED: window.confirm() has been removed here.
  function deleteResume(id) {
    // if (!window.confirm("Delete this resume?")) return; // This line was removed
    setResumes(prev => prev.filter(r => r.id !== id));
    if (selected?.id === id) setSelected(null);
    showAlert("Resume deleted.", "error");
  }

  /* ---------- Logo upload/remove ---------- */
  function handleLogoUpload(e) {
    const f = e.target.files?.[0];
    if (!f || !selected) {
      showAlert("No file selected or no resume open.", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = ev => {
      selected.branding = selected.branding || {};
      selected.branding.logoDataUrl = ev.target.result;
      setSelected({ ...selected });
      saveSelected(); 
      showAlert("Logo uploaded and saved.", "success");
    };
    reader.readAsDataURL(f);
  }

  function removeLogo() {
    if (!selected || !selected.branding?.logoDataUrl) {
        showAlert("No logo to remove.", "error");
        return;
    }

    selected.branding.logoDataUrl = ""; 
    setSelected({ ...selected }); 
    saveSelected(); 
    
    if (fileInputRef.current) {
        fileInputRef.current.value = "";
    }

    showAlert("Logo removed.", "error");
  }

  /* ---------- Layout Change Handler ---------- */
  function handleLayoutChange(e) {
    const newLayout = e.target.value;
    if (!selected) return;
    setSelected({ ...selected, layout: newLayout });
    showAlert(`Layout changed to ${newLayout}.`, "success");
  }
  // ------------------------------------------

  /* ---------- AI and Integrations Logic ---------- */
  async function generateAIEnhancements() {
    if (!selected) return;
    setAiLoading(true);

    const useGemini = !!integrations.GEMINI_KEY;
    const useOpenAI = !!integrations.OPENAI_KEY;

    if (!useGemini && !useOpenAI) {
      showAlert("Please enter a Gemini or OpenAI API key in Integrations.", "error");
      setAiLoading(false);
      return;
    }

    const currentContent = JSON.stringify(selected.data);
    const prompt = `Enhance the following resume data: ${currentContent}. Focus on improving the summary and generating detailed, action-oriented experience bullets.`;

    try {
      let result;
      if (useGemini) {
        result = await callGemini(integrations.GEMINI_KEY, prompt);
        showAlert("Gemini enhanced your resume data!", "success");
      } else {
        result = await callOpenAI(integrations.OPENAI_KEY, prompt);
        showAlert("OpenAI enhanced your resume data!", "success");
      }
      
      const parsed = JSON.parse(result);
      
      // Merge results into selected data
      setSelected(prev => ({
        ...prev,
        data: {
          ...prev.data,
          summary: parsed.summary || prev.data.summary,
          skills: parsed.skills.join(', ') || prev.data.skills,
          // For a mock, we'll just add one new experience item for demo
          experience: parsed.bullets.length > 0 ? [
              { company: "AI-Generated Improvement", role: "Key Accomplishment", years: "Current" },
              ...prev.data.experience 
            ] : prev.data.experience
        }
      }));
      saveSelected();

    } catch (e) {
      showAlert(`AI generation failed: ${e.message}`, "error");
    } finally {
      setAiLoading(false);
    }
  }

  async function mockImportFromLinkedIn() {
    const username = integrations.LINKEDIN_USERNAME;
    if (!username) {
        showAlert("Please enter your LinkedIn Username in the Integrations panel.", "error");
        return;
    }

    try {
        setAiLoading(true);
        const importedData = await mockLinkedInImport(username);
        
        // Update the current selected resume or create a new one
        if (selected) {
            setSelected(prev => ({
                ...prev,
                title: `${importedData.name} - LinkedIn Import`,
                data: {
                    ...importedData,
                    experience: importedData.experience || prev.data.experience,
                    education: importedData.education || prev.data.education
                }
            }));
        } else {
            const newResume = makeEmptyResume();
            newResume.title = `${importedData.name} - LinkedIn Import`;
            newResume.data = importedData;
            setResumes(prev => [newResume, ...prev]);
            setSelected(newResume);
        }
        showAlert(`Successfully mocked import of data from LinkedIn for user: ${username}`, "success");
    } catch (e) {
        showAlert(`LinkedIn import failed: ${e.message}`, "error");
    } finally {
        setAiLoading(false);
    }
  }

  async function mockPublishToLinkedIn() {
    const username = integrations.LINKEDIN_USERNAME;
    if (!username) {
        showAlert("Please enter your LinkedIn Username in the Integrations panel to publish.", "error");
        return;
    }
    if (!selected) {
        showAlert("No resume selected to publish.", "error");
        return;
    }

    setAiLoading(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    setAiLoading(false);
    
    // In a real application, this would involve a complex API interaction (OAuth, data formatting).
    showAlert(`Successfully mocked publishing of "${selected.title}" to LinkedIn profile: ${username}!`, "success", 6000);
  }
  // -------------------------------------------------------------

  /* ---------- Menu actions ---------- */
  function goHome() {
    setSelected(null); // Close editor
    setShowIntegrations(false); // Close integrations
    setMenuOpen(false); // Close menu
  }

  function toggleIntegrations() {
    setShowIntegrations(s => {
      if (!s) setSelected(null); // When opening integrations, close editor
      return !s;
    });
    setMenuOpen(false); // Close menu
  }

  /* ---------- Menu items ---------- */
  const menuItems = [
    { label: "🏠 Home", action: goHome }, 
    { label: "➕ Create Resume", action: createResume },
    { label: "⚙️ Integrations", action: toggleIntegrations }, 
    { label: theme === "dark" ? "🌞 Light Mode" : "🌙 Dark Mode", action: toggleTheme },
    { label: "🗑 Clear All", action: () => { 
        if (!window.confirm("Are you sure you want to delete ALL local resumes?")) return;
        setResumes([]); 
        saveJSON(storageKey, []); 
        setSelected(null);
        showAlert("All local resumes cleared.", "error"); 
        setMenuOpen(false);
    } },
    { label: "🚪 Logout", action: onLogout }
  ];

  /* ---------- Conditional Rendering (Exclusive View Logic) ---------- */
  let mainContent;

  if (showIntegrations) {
    // 1. Integrations Panel is OPEN
    mainContent = (
      <motion.div className="card integrations-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}>
        <h3>Integrations & Layouts</h3>
        <p className="muted">Configure your AI and Data sources here.</p>

        <div className="integration-row">
          <label>Gemini API Key</label>
          <input placeholder="Gemini key" value={integrations.GEMINI_KEY || ""} onChange={e => setIntegrations(i => ({ ...i, GEMINI_KEY: e.target.value }))} />
          <button className="btn" onClick={() => { saveJSON(INTEGRATIONS_KEY, integrations); showAlert("Gemini Key Saved.", "success"); }}>Save</button>
        </div>

        <div className="integration-row">
          <label>OpenAI API Key</label>
          <input placeholder="OpenAI key" value={integrations.OPENAI_KEY || ""} onChange={e => setIntegrations(i => ({ ...i, OPENAI_KEY: e.target.value }))} />
          <button className="btn" onClick={() => { saveJSON(INTEGRATIONS_KEY, integrations); showAlert("OpenAI Key Saved.", "success"); }}>Save</button>
        </div>

        <div className="integration-row" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
          <label style={{marginBottom: '5px'}}>LinkedIn Username</label>
          <div style={{ display: 'flex', gap: '10px', width: '100%' }}>
            <input placeholder="LinkedIn handle" value={integrations.LINKEDIN_USERNAME || ""} onChange={e => setIntegrations(i => ({ ...i, LINKEDIN_USERNAME: e.target.value }))} style={{ flex: 1 }} />
            <button className="btn secondary" onClick={() => { saveJSON(INTEGRATIONS_KEY, integrations); showAlert("LinkedIn username saved.", "success"); }}>Save</button>
          </div>
          <button 
              className="btn primary" 
              onClick={mockImportFromLinkedIn} 
              disabled={aiLoading || !integrations.LINKEDIN_USERNAME}
              style={{ marginTop: '10px' }}
          >
              <FiUpload /> {aiLoading ? 'Importing...' : 'Import Data from LinkedIn'}
          </button>
        </div>

        <hr style={{width: "100%", border: "1px solid var(--color-border-card)", margin: "1rem 0"}}/>

        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <button className="btn secondary" onClick={() => setShowIntegrations(false)}>Close</button>
        </div>
      </motion.div>
    );
  } else if (selected) {
    // 2. Resume Editor and Preview are OPEN (Side-by-Side)
    mainContent = (
      <motion.div className="resume-editor-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ display: 'flex', gap: '20px', height: '100%', overflow: 'hidden' }}>
        
        {/* Editor (Left Panel) */}
        <div className="editor-controls-panel" style={{ flex: '1', minWidth: '350px', maxWidth: '450px', overflowY: 'auto', paddingRight: '10px' }}>
            <div className="resume-editor">
                <h3>Editing: {selected.title} (Layout: **{selected.layout.toUpperCase()}**)</h3>
                <input className="input" placeholder="Resume Title" value={selected.title} onChange={e => setSelected({ ...selected, title: e.target.value })} />

                {/* AI & Publish Actions */}
                <div style={{ display: 'flex', gap: '10px', margin: '1rem 0', flexWrap: 'wrap' }}>
                    <button 
                        className="btn primary" 
                        onClick={generateAIEnhancements}
                        disabled={aiLoading || (!integrations.GEMINI_KEY && !integrations.OPENAI_KEY)}
                    >
                        <FiZap /> {aiLoading ? 'AI Generating...' : 'Generate/Enhance with AI'}
                    </button>
                    <button 
                        className="btn secondary" 
                        onClick={mockPublishToLinkedIn}
                        disabled={aiLoading || !integrations.LINKEDIN_USERNAME}
                    >
                        <FiUpload /> {aiLoading ? 'Publishing...' : 'Publish to LinkedIn'}
                    </button>
                </div>
                
                {/* Layout Selector */}
                <div className="layout-selector" style={{margin: '1rem 0', display: 'flex', gap: '10px', alignItems: 'center'}}>
                    <label style={{fontWeight: 'bold'}}>Choose Layout:</label>
                    <select className="input" value={selected.layout} onChange={handleLayoutChange} style={{width: 'auto', padding: '10px'}}>
                        <option value="modern">Modern</option>
                        <option value="classic">Classic</option>
                        <option value="compact">Compact</option>
                    </select>
                </div>
                
                {/* Logo upload */}
                <div className="logo-upload">
                    <label>Upload Logo</label>
                    <input type="file" ref={fileInputRef} onChange={handleLogoUpload} />
                    
                    {selected.branding?.logoDataUrl ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '1rem' }}>
                            <img src={selected.branding.logoDataUrl} alt="Logo" style={{ maxWidth: 120, border: '1px solid var(--color-border-card)' }} />
                            <button className="btn secondary" onClick={removeLogo}><FiTrash2 /> Remove Logo</button> 
                        </div>
                    ) : (
                        <p className="muted" style={{marginTop: '0.5rem'}}>No logo uploaded.</p>
                    )}
                </div>

                {/* Sections editor */}
                {selected.sectionsOrder.map(section => (
                    <SectionEditor key={section} section={section} data={selected.data} onChange={d => setSelected({ ...selected, data: d })} />
                ))}

                <div style={{ marginTop: 24, display: "flex", gap: 12, marginBottom: '50px' }}>
                    <button className="btn primary" onClick={saveSelected}><FiSave /> Save</button>
                    <button className="btn secondary" onClick={() => { setSelected(null); showAlert("Editor closed.", "success"); }}><FiHome /> Home</button>
                    <button className="btn" onClick={() => { exportPDF(selected); showAlert("PDF export started.", "success"); }}>Export PDF</button>
                </div>
            </div>
        </div>

        {/* Preview (Right Panel) */}
        <div className="preview-panel" style={{ flex: '1.5', overflowY: 'auto', background: 'var(--color-background-secondary)', padding: '20px', borderRadius: '10px' }}>
            <ResumePreview resume={selected} />
        </div>
      </motion.div>
    );
  } else {
    // 3. Default: Resume List is OPEN
    mainContent = (
      <motion.div className="resume-list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <h3>Your Resumes</h3>
        <button className="btn primary" onClick={createResume}>Create New</button>
        <div className="resumes-grid">
          {resumes.length === 0 && <p className="muted">No resumes yet. Click Create New</p>}
          {resumes.map(r => (
            <div className="card resume-card" key={r.id}>
              <h4>{r.title} ({r.layout})</h4> 
              <div className="card-actions">
                <button onClick={() => openResume(r)}>Edit</button>
                <button onClick={() => deleteResume(r.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      </motion.div>
    );
  }

  /* ---------- Render ---------- */
  return (
    <div className="dashboard-page full-height">
      {/* Floating menu button */}
      <motion.div className="floating-menu-btn" onClick={() => setMenuOpen(v => !v)} whileHover={{ scale: 1.05 }}>
        <FiMenu size={22} />
      </motion.div>

      {/* Floating menu panel */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div className="floating-menu-panel" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }}>
            {menuItems.map((m, i) => <button key={i} onClick={m.action}>{m.label}</button>)}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <motion.h2 className="user-title" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        Welcome, <span>{user.name}</span>
      </motion.h2>

      {/* Main content container with AnimatePresence for transitions between views */}
      <div className="dashboard-content full-height">
        <AnimatePresence mode="wait">
          <motion.div key={showIntegrations ? "integrations" : selected ? "editor" : "list"}>
            {mainContent}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* -----------------------------------------------------------------
 * ---------- RESUME PREVIEW COMPONENT (Layout Logic Here) ----------
 * -----------------------------------------------------------------
 */
function ResumePreview({ resume }) {
  const { data, branding, layout } = resume;

  // Common styles
  const styles = {
    modern: {
      header: { textAlign: 'left', borderBottom: '2px solid var(--color-primary)', paddingBottom: '5px' },
      name: { fontSize: '2em', color: 'var(--color-primary)' },
      title: { fontSize: '1.2em', color: 'var(--color-text-secondary)', marginBottom: '15px' },
      sectionTitle: { fontSize: '1.3em', borderBottom: '1px solid #ccc', marginTop: '20px', paddingBottom: '5px', color: 'var(--color-primary)' },
      experienceTitle: { fontWeight: 'bold' }
    },
    classic: {
      header: { textAlign: 'center', borderBottom: '3px double #000', paddingBottom: '8px', marginBottom: '15px' },
      name: { fontSize: '2.5em', fontWeight: 'bold', textTransform: 'uppercase' },
      title: { fontSize: '1.2em', fontStyle: 'italic', color: 'var(--color-text-secondary)' },
      sectionTitle: { fontSize: '1.4em', borderBottom: '1px solid #000', marginTop: '25px', paddingBottom: '5px', textAlign: 'center' },
      experienceTitle: { fontWeight: 'bold' }
    },
    compact: {
      header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--color-border-card)', paddingBottom: '10px' },
      name: { fontSize: '1.5em', fontWeight: 'bold' },
      title: { fontSize: '0.9em', color: 'var(--color-text-secondary)' },
      sectionTitle: { fontSize: '1em', background: 'var(--color-primary)', color: 'white', padding: '5px 10px', marginTop: '15px', marginBottom: '10px' },
      experienceTitle: { fontWeight: 'bold', fontSize: '0.95em' }
    }
  };

  const currentStyle = styles[layout] || styles.modern; // Fallback to modern

  return (
    <div className={`resume-preview ${layout}`}>
      <h2 style={{ textAlign: 'center', marginBottom: '10px' }}>Live Preview: {layout.toUpperCase()}</h2>

      <div className="resume-paper" style={{ 
          background: 'white', 
          color: '#333', 
          padding: '40px', 
          boxShadow: '0 0 10px rgba(0,0,0,0.1)',
          minHeight: '297mm', // A4 height mock
          width: '210mm',     // A4 width mock
          margin: '0 auto' 
        }}>
        
        {/* HERO SECTION */}
        <div style={currentStyle.header}>
            {branding.logoDataUrl && <img src={branding.logoDataUrl} alt="Logo" style={{ maxHeight: '50px', float: 'right' }} />}
            <div style={{...currentStyle.name, color: currentStyle.name.color || '#333'}}>{data.name || "YOUR NAME"}</div>
            <div style={currentStyle.title}>{data.title || "Your Professional Title"}</div>
        </div>
        
        {/* SUMMARY */}
        {data.summary && (
            <>
                <div style={currentStyle.sectionTitle}>SUMMARY</div>
                <p style={{ fontSize: '0.9em', lineHeight: '1.5' }}>{data.summary}</p>
            </>
        )}

        {/* EXPERIENCE */}
        {data.experience.length > 0 && data.experience[0].company && (
            <>
                <div style={currentStyle.sectionTitle}>EXPERIENCE</div>
                {data.experience.map((exp, i) => (
                    <div key={i} style={{ marginBottom: '10px' }}>
                        <div style={currentStyle.experienceTitle}>{exp.role || "Role"} at {exp.company || "Company"}</div>
                        <div style={{ fontSize: '0.85em', color: '#666' }}>{exp.years || "Years"}</div>
                    </div>
                ))}
            </>
        )}

        {/* EDUCATION */}
        {data.education.length > 0 && data.education[0].school && (
            <>
                <div style={currentStyle.sectionTitle}>EDUCATION</div>
                {data.education.map((edu, i) => (
                    <div key={i} style={{ marginBottom: '10px' }}>
                        <div style={currentStyle.experienceTitle}>{edu.degree || "Degree"} at {edu.school || "School"}</div>
                        <div style={{ fontSize: '0.85em', color: '#666' }}>{edu.year || "Year"}</div>
                    </div>
                ))}
            </>
        )}

        {/* SKILLS */}
        {data.skills && (
            <>
                <div style={currentStyle.sectionTitle}>SKILLS</div>
                <p style={{ fontSize: '0.9em' }}>{data.skills}</p>
            </>
        )}
      </div>
    </div>
  );
}
/* -----------------------------------------------------------------
 * -----------------------------------------------------------------
 */

/* ---------- Section editor ---------- */
function SectionEditor({ section, data, onChange }) {
  const handleChange = (field, value, index) => {
    const copy = JSON.parse(JSON.stringify(data));
    if (Array.isArray(copy[section])) copy[section][index][field] = value;
    else copy[section] = value;
    onChange(copy);
  };

  const addItem = (sectionName) => {
    const copy = JSON.parse(JSON.stringify(data));
    if (sectionName === "experience") copy.experience.push({ company: "", role: "", years: "" });
    if (sectionName === "education") copy.education.push({ school: "", degree: "", year: "" });
    onChange(copy);
  };

  const removeItem = (sectionName, index) => {
    const copy = JSON.parse(JSON.stringify(data));
    copy[sectionName].splice(index, 1);
    onChange(copy);
  };


  switch (section) {
    case "hero":
      return (
        <div className="section-editor card">
          <h4>Hero Section</h4>
          <input className="input" placeholder="Name" value={data.name} onChange={e => onChange({ ...data, name: e.target.value })} />
          <input className="input" placeholder="Title" value={data.title} onChange={e => onChange({ ...data, title: e.target.value })} />
        </div>
      );
    case "summary":
      return (
        <div className="section-editor card">
          <h4>Summary</h4>
          <textarea className="input" placeholder="Summary" value={data.summary} onChange={e => onChange({ ...data, summary: e.target.value })} />
        </div>
      );
    case "experience":
      return (
        <div className="section-editor card">
          <h4>Experience</h4>
          {data.experience.map((exp, i) => (
            <div key={i} style={{ marginBottom: 12, border: '1px solid var(--color-border-card)', padding: '15px', borderRadius: '10px' }}>
              <input className="input" placeholder="Company" value={exp.company} onChange={e => handleChange("company", e.target.value, i)} />
              <input className="input" placeholder="Role" value={exp.role} onChange={e => handleChange("role", e.target.value, i)} />
              <input className="input" placeholder="Years" value={exp.years} onChange={e => handleChange("years", e.target.value, i)} />
              <button className="btn secondary" style={{marginTop: '10px'}} onClick={() => removeItem("experience", i)}>Remove</button>
            </div>
          ))}
          <button className="btn primary" onClick={() => addItem("experience")}>Add Experience</button>
        </div>
      );
    case "education":
      return (
        <div className="section-editor card">
          <h4>Education</h4>
          {data.education.map((edu, i) => (
            <div key={i} style={{ marginBottom: 12, border: '1px solid var(--color-border-card)', padding: '15px', borderRadius: '10px' }}>
              <input className="input" placeholder="School" value={edu.school} onChange={e => handleChange("school", e.target.value, i)} />
              <input className="input" placeholder="Degree" value={edu.degree} onChange={e => handleChange("degree", e.target.value, i)} />
              <input className="input" placeholder="Year" value={edu.year} onChange={e => handleChange("year", e.target.value, i)} />
              <button className="btn secondary" style={{marginTop: '10px'}} onClick={() => removeItem("education", i)}>Remove</button>
            </div>
          ))}
          <button className="btn primary" onClick={() => addItem("education")}>Add Education</button>
        </div>
      );
    case "skills":
      return (
        <div className="section-editor card">
          <h4>Skills</h4>
          <input className="input" placeholder="Comma separated skills" value={data.skills} onChange={e => onChange({ ...data, skills: e.target.value })} />
        </div>
      );
    default:
      return null;
  }
}

/* ---------- Export PDF ---------- */
function exportPDF(resume) {
  const doc = new jsPDF();
  let y = 20;
  
  // NOTE: In a real application, this entire function would be dynamically changed 
  // based on the `resume.layout` property (e.g., using a two-column layout 
  // for 'compact' or using different fonts for 'classic'). 
  // For this example, we keep the basic generation but acknowledge the layout choice.

  const addText = (text, size = 12, isBold = false) => {
    // Basic font/size selection based on layout can be done here.
    if (resume.layout === 'classic') doc.setFont('times', isBold ? 'bold' : 'normal');
    else doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    
    doc.setFontSize(size);
    doc.text(text, 20, y);
    y += size / 2 + 3; // Line spacing based on size
    if (y > 280) { // Check for page overflow
      doc.addPage();
      y = 20;
    }
  };

  addText(`-- Layout: ${resume.layout.toUpperCase()} --`, 10);
  addText(resume.data.name, 24, true);
  addText(resume.data.title, 16);
  y += 5;

  addText("--- Summary ---", 14, true);
  doc.setFontSize(12);
  const summaryLines = doc.splitTextToSize(resume.data.summary, 170);
  doc.text(summaryLines, 20, y);
  y += (summaryLines.length * 5) + 5;

  addText("--- Experience ---", 14, true);
  resume.data.experience.forEach(e => {
    addText(`${e.role} at ${e.company} (${e.years})`, 12);
  });
  y += 5;

  addText("--- Education ---", 14, true);
  resume.data.education.forEach(e => {
    addText(`${e.degree} at ${e.school} (${e.year})`, 12);
  });
  y += 5;

  addText("--- Skills ---", 14, true);
  addText(resume.data.skills, 12);

  doc.save(`${resume.title}-${resume.layout}.pdf`);
}