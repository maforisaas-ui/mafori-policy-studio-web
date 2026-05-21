import React, { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";

const cvHTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>Tanyaradzwa Livingstone Bvute — CV</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet"/>
<style>
  *, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }
  @page { size: A4 portrait; margin: 0; }

  body {
    font-family: 'Inter', Arial, sans-serif;
    font-size: 9.5pt;
    color: #1a1a2e;
    background: #fff;
    line-height: 1.55;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .page {
    width: 210mm;
    min-height: 297mm;
    display: grid;
    grid-template-columns: 62mm 1fr;
    background: #fff;
  }

  /* ── LEFT SIDEBAR ── */
  .sidebar {
    background: #0f1c3a;
    color: #cbd5e1;
    padding: 28px 20px 28px;
    min-height: 297mm;
  }

  .sidebar-section { margin-bottom: 22px; }
  .sidebar-section:last-child { margin-bottom: 0; }

  .sidebar h3 {
    font-size: 7.5pt;
    font-weight: 700;
    letter-spacing: 1.8px;
    text-transform: uppercase;
    color: #94a3b8;
    border-bottom: 1px solid #1e3a6e;
    padding-bottom: 5px;
    margin-bottom: 10px;
  }

  .sidebar ul { list-style: none; }
  .sidebar ul li {
    font-size: 8.5pt;
    color: #c8d4e8;
    padding: 2.5px 0;
    padding-left: 10px;
    position: relative;
    line-height: 1.5;
  }
  .sidebar ul li::before {
    content: '▸';
    position: absolute;
    left: 0;
    color: #3b82f6;
    font-size: 7pt;
    top: 3px;
  }

  .edu-item { margin-bottom: 10px; }
  .edu-item .degree { font-size: 8.5pt; font-weight: 700; color: #e2e8f0; line-height: 1.4; }
  .edu-item .school { font-size: 8pt; color: #94a3b8; margin-top: 1px; }
  .edu-item .years { font-size: 7.5pt; color: #64748b; margin-top: 1px; }

  /* ── MAIN CONTENT ── */
  .main {
    background: #fff;
    display: flex;
    flex-direction: column;
  }

  /* Header */
  .header {
    background: #1a2d5a;
    color: #fff;
    padding: 26px 28px 20px;
  }
  .header h1 {
    font-size: 18pt;
    font-weight: 700;
    letter-spacing: 1.5px;
    text-transform: uppercase;
    line-height: 1.15;
    margin-bottom: 6px;
  }
  .roles {
    font-size: 7.5pt;
    font-weight: 500;
    color: #93c5fd;
    letter-spacing: 1px;
    text-transform: uppercase;
    line-height: 1.8;
  }
  .roles span { margin-right: 6px; }
  .roles span:not(:last-child)::after { content: ' |'; color: #3b82f6; margin-left: 6px; }

  /* Contact bar */
  .contact-bar {
    background: #f1f5f9;
    border-bottom: 1px solid #e2e8f0;
    padding: 8px 28px;
    display: flex;
    flex-wrap: wrap;
    gap: 6px 18px;
  }
  .contact-item {
    font-size: 8pt;
    color: #334155;
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .contact-icon { color: #2563eb; font-size: 9pt; }

  /* Body */
  .body { padding: 18px 28px 24px; flex: 1; }

  .section { margin-bottom: 18px; }
  .section:last-child { margin-bottom: 0; }

  .section-title {
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 2px;
    text-transform: uppercase;
    color: #1a2d5a;
    border-left: 3px solid #2563eb;
    padding-left: 8px;
    margin-bottom: 10px;
    line-height: 1;
  }

  /* Summary */
  .summary p {
    font-size: 8.8pt;
    color: #374151;
    line-height: 1.7;
  }

  /* Experience */
  .job { margin-bottom: 14px; }
  .job:last-child { margin-bottom: 0; }

  .job-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 2px;
  }
  .job-title {
    font-size: 9pt;
    font-weight: 700;
    color: #111827;
  }
  .job-date {
    font-size: 7.5pt;
    font-weight: 600;
    color: #fff;
    background: #1a2d5a;
    padding: 2px 8px;
    border-radius: 3px;
    white-space: nowrap;
    flex-shrink: 0;
    margin-left: 8px;
  }
  .job-company {
    font-size: 8pt;
    color: #2563eb;
    font-weight: 600;
    margin-bottom: 4px;
  }
  .job-company span {
    font-weight: 400;
    color: #6b7280;
    margin-left: 4px;
  }
  .job ul { list-style: none; padding: 0; }
  .job ul li {
    font-size: 8.5pt;
    color: #374151;
    padding-left: 12px;
    position: relative;
    line-height: 1.6;
    margin-bottom: 1px;
  }
  .job ul li::before {
    content: '▸';
    position: absolute;
    left: 0;
    color: #2563eb;
    font-size: 7pt;
    top: 3px;
  }

  /* Projects */
  .project-item { margin-bottom: 6px; }
  .project-item strong { font-size: 8.5pt; color: #111827; }
  .project-item span { font-size: 8.5pt; color: #374151; }

  .divider { border: none; border-top: 1px solid #e5e7eb; margin: 3px 0 12px; }
</style>
</head>
<body>
<div class="page">

  <!-- SIDEBAR -->
  <div class="sidebar">

    <div class="sidebar-section">
      <h3>Core Skills</h3>
      <ul>
        <li>Full Stack Web Development</li>
        <li>System Architecture &amp; Design</li>
        <li>API Development</li>
        <li>Database Management</li>
        <li>Graphic Design</li>
        <li>Cinematography &amp; Video Production</li>
        <li>Music Production &amp; Sound Engineering</li>
      </ul>
    </div>

    <div class="sidebar-section">
      <h3>Technologies</h3>
      <ul>
        <li>HTML, CSS, JavaScript</li>
        <li>Adobe Photoshop</li>
        <li>Adobe Illustrator</li>
        <li>Final Cut Pro</li>
        <li>After Effects</li>
        <li>Cinema 4D</li>
        <li>Multimedia Production Tools</li>
      </ul>
    </div>

    <div class="sidebar-section">
      <h3>Professional Skills</h3>
      <ul>
        <li>Problem Solving</li>
        <li>Team Leadership</li>
        <li>Project Management</li>
        <li>Communication &amp; Collaboration</li>
      </ul>
    </div>

    <div class="sidebar-section">
      <h3>Education</h3>
      <div class="edu-item">
        <div class="degree">Diploma in Graphic Designing</div>
        <div class="school">Microcomputer Science Certified Academy</div>
        <div class="years">2008 – 2012</div>
      </div>
      <div class="edu-item">
        <div class="degree">G.C.E Ordinary Level</div>
        <div class="school">Secondary Education</div>
        <div class="years">2000 – 2004</div>
      </div>
    </div>

    <div class="sidebar-section">
      <h3>References</h3>
      <ul>
        <li style="font-style:italic;color:#64748b">Available upon request</li>
      </ul>
    </div>

  </div>

  <!-- MAIN -->
  <div class="main">

    <div class="header">
      <h1>Tanyaradzwa<br/>Livingstone Bvute</h1>
      <div class="roles">
        <span>Full Stack Software Developer</span>
        <span>App Builder</span>
        <span>Music Producer</span>
        <span>Cinematographer</span>
        <span>Graphic Designer</span>
        <span>Record Label Executive</span>
      </div>
    </div>

    <div class="contact-bar">
      <div class="contact-item"><span class="contact-icon">📍</span> Centurion, Gauteng, South Africa</div>
      <div class="contact-item"><span class="contact-icon">📞</span> +27 78 251 6591</div>
      <div class="contact-item"><span class="contact-icon">✉️</span> litrikvibes@gmail.com</div>
      <div class="contact-item"><span class="contact-icon">🔗</span> linkedin.com/in/tanyaradzwa-bvute-aa687a101</div>
    </div>

    <div class="body">

      <div class="section summary">
        <div class="section-title">Professional Summary</div>
        <p>Full Stack Software Developer and Multimedia Specialist with strong experience in web development, system architecture, and digital media production. Proven track record in building scalable systems, including multi-level marketing platforms, and delivering high-quality graphic and video content. Combines technical development skills with creative expertise in cinematography and music production to produce innovative digital solutions.</p>
      </div>

      <hr class="divider"/>

      <div class="section">
        <div class="section-title">Professional Experience</div>

        <div class="job">
          <div class="job-header">
            <div class="job-title">Full Stack Developer &amp; Multimedia Specialist</div>
            <div class="job-date">June 2022 – August 2023</div>
          </div>
          <div class="job-company">Icura Health <span>· South Africa</span></div>
          <ul>
            <li>Developed and maintained web platforms and internal systems</li>
            <li>Designed and built a multi-level marketing (MLM) system</li>
            <li>Implemented multi-marketing system architecture to support business growth</li>
            <li>Managed website updates, maintenance, and performance optimisation</li>
            <li>Produced graphic and digital media content for branding and marketing</li>
            <li>Collaborated with cross-functional teams to improve system usability</li>
          </ul>
        </div>

        <div class="job">
          <div class="job-header">
            <div class="job-title">Head of Media Department</div>
            <div class="job-date">April 2014 – Present</div>
          </div>
          <div class="job-company">Fire City International Church <span>· Harare</span></div>
          <ul>
            <li>Lead media production for services and events</li>
            <li>Manage multimedia team and production schedules</li>
            <li>Produce video, graphics, and broadcast content</li>
            <li>Oversee technical operations: lighting, sound, and live production</li>
            <li>Train and mentor media team members</li>
          </ul>
        </div>

        <div class="job">
          <div class="job-header">
            <div class="job-title">Head Producer / Multimedia Producer</div>
            <div class="job-date">April 2012 – Present</div>
          </div>
          <div class="job-company">Stars Records <span>· Harare</span></div>
          <ul>
            <li>Manage music and video production projects end-to-end</li>
            <li>Direct recording sessions and creative production</li>
            <li>Discover and develop new talent</li>
            <li>Handle budgeting and production planning</li>
            <li>Produce multimedia content including video and audio</li>
          </ul>
        </div>

        <div class="job">
          <div class="job-header">
            <div class="job-title">Technical Director</div>
            <div class="job-date">March 2014 – June 2016</div>
          </div>
          <div class="job-company">Studioflex Media Concept <span>· Harare</span></div>
          <ul>
            <li>Oversaw technical design and system implementation</li>
            <li>Evaluated software solutions and performance</li>
            <li>Identified risks and recommended improvements</li>
            <li>Established technical standards and workflows</li>
          </ul>
        </div>

        <div class="job">
          <div class="job-header">
            <div class="job-title">Graphic Designer</div>
            <div class="job-date">August 2016 – January 2017</div>
          </div>
          <div class="job-company">H1 Zim Studio <span>· Harare</span></div>
          <ul>
            <li>Designed marketing materials: flyers, brochures, banners</li>
            <li>Supported web and social media design projects</li>
            <li>Prepared files for print and digital production</li>
            <li>Collaborated with marketing and creative teams</li>
          </ul>
        </div>
      </div>

      <hr class="divider"/>

      <div class="section">
        <div class="section-title">Key Projects</div>
        <div class="project-item">
          <strong>Multi-Level Marketing System: </strong>
          <span>Designed and developed a scalable MLM platform with user hierarchy, commission tracking, and reporting.</span>
        </div>
        <div class="project-item">
          <strong>Multi-Marketing Platform: </strong>
          <span>Built a system supporting multiple marketing channels and automation.</span>
        </div>
        <div class="project-item">
          <strong>Media Production Systems: </strong>
          <span>Delivered end-to-end multimedia production for events, branding, and digital platforms.</span>
        </div>
      </div>

    </div>
  </div>

</div>
</body>
</html>`;

export default function CVBuilder() {
  const iframeRef = useRef(null);

  const handlePrint = () => {
    const win = window.open("", "_blank", "width=900,height=700");
    win.document.write(cvHTML);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 1500);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Toolbar */}
      <div className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between sticky top-0 z-10 shadow-sm">
        <div>
          <h1 className="font-heading font-bold text-lg">Tanyaradzwa Bvute — CV</h1>
          <p className="text-xs text-muted-foreground">High-definition, A4 aligned. Print or Save as PDF.</p>
        </div>
        <Button onClick={handlePrint} className="gap-2 bg-slate-800 text-white hover:bg-slate-700 font-semibold">
          <Printer className="w-4 h-4" /> Print / Save as PDF
        </Button>
      </div>

      {/* Preview */}
      <div className="flex-1 flex items-start justify-center py-8 px-4">
        <div className="shadow-2xl rounded-sm overflow-hidden" style={{ width: "794px" }}>
          <iframe
            ref={iframeRef}
            srcDoc={cvHTML}
            style={{ width: "794px", height: "1122px", border: "none", display: "block" }}
            title="CV Preview"
          />
        </div>
      </div>
    </div>
  );
}