import React, { useState } from "react";
import "./App.css";
import projects from "./projects";
import ChatWidget from "./components/ChatWidget";

function App() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");

  // Automatically get all categories from projects.js
  const categories = [
    "All",
    ...new Set(projects.map((project) => project.category)),
  ];

  // Search and category filtering
  const filteredProjects = projects.filter((project) => {
    const searchText = search.toLowerCase().trim();

    const matchesCategory =
      category === "All" || project.category === category;

    // Search project title, category, technology and description
    const searchableText = [
      project.title,
      project.category,
      project.description,
      ...project.tech,
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch = searchableText.includes(searchText);

    return matchesCategory && matchesSearch;
  });

  return (
    <div className="app">
      {/* NAVBAR */}
      <nav className="navbar">
        <a className="logo" href="#home">
          PROJECT <span>HUB.</span>
        </a>

        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#projects">Projects</a>
          <a href="#about">About</a>
        </div>
      </nav>

      {/* HERO SECTION */}
      <section className="hero" id="home">
        <div className="hero-content">
          <p className="tagline">WELCOME TO PROJECT HUB</p>

          <h1>
            Find Your Perfect <span>Academic Project</span>
          </h1>

          <p className="hero-description">
            Explore innovative BCA projects, discover technologies
            and find inspiration for your academic journey.
          </p>

          <a href="#projects" className="primary-btn">
            Explore Projects →
          </a>
        </div>
      </section>

      {/* PROJECT SECTION */}
      <section className="projects-section" id="projects">
        <div className="section-heading">
          <p>OUR COLLECTION</p>
          <h2>Explore Projects</h2>
          <span>
            Find projects based on your preferred technologies.
          </span>
        </div>

        {/* PROJECT COUNT */}
        <p className="project-count">
          Showing {filteredProjects.length} of {projects.length} Projects
        </p>

        {/* SEARCH BAR */}
        <input
          className="search-box"
          type="search"
          placeholder="Search projects, Python, AI, ML, Java, PHP..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {/* CATEGORY FILTERS */}
        <div className="filter-buttons">
          {categories.map((item) => (
            <button
              key={item}
              className={category === item ? "active" : ""}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>

        {/* PROJECT CARDS */}
        <div className="project-grid">
          {filteredProjects.map((project) => (
            <div className="project-card" key={project.id}>
              <div className="project-icon">💻</div>

              <span className="project-category">
                {project.category}
              </span>

              <h3>{project.title}</h3>

              <p className="project-description">
                {project.description}
              </p>

              <div className="tech-list">
                {project.tech.map((tech) => (
                  <span key={tech}>{tech}</span>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* NO RESULTS */}
        {filteredProjects.length === 0 && (
          <p className="no-results">
            No projects found. Try searching Python, AI, Machine
            Learning or another technology.
          </p>
        )}
      </section>

      {/* ABOUT SECTION */}
      <section className="about-section" id="about">
        <div className="about-content">
          <p className="small-heading">WHO WE ARE</p>

          <h2>About Project Hub</h2>

          <p>
            Project Hub is a platform for BCA students to explore
            academic project ideas, understand different technologies
            and discover projects for their academic journey.
          </p>

          <p>
            Our goal is to make project discovery easier and help
            students find ideas for their academic development.
          </p>
        </div>
      </section>

      {/* FOOTER */}
      <footer>
        <h3>PROJECT HUB.</h3>
        <p>Explore. Learn. Build.</p>
        <p>© 2026 Project Hub. All Rights Reserved.</p>
      </footer>

      {/* STUDENT CHAT */}
      <ChatWidget />
    </div>
  );
}

export default App;