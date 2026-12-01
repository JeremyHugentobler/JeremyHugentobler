/**
 * Minimal client-side behavior:
 * 1. Mobile navigation drawer toggle
 * 2. Category filtering on projects.html
 * 3. Interactive 3D Geodesic Wireframe + Point Cloud Canvas in Hero
 */

document.addEventListener("DOMContentLoaded", () => {
  // 1. Mobile Navigation Toggle
  const menuBtn = document.getElementById("mobile-menu-btn");
  const navLinks = document.getElementById("nav-links");

  if (menuBtn && navLinks) {
    menuBtn.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(isOpen));
    });

    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        navLinks.classList.remove("open");
        menuBtn.setAttribute("aria-expanded", "false");
      });
    });
  }

  // 2. Project Category Filtering (projects.html)
  const filterBtns = document.querySelectorAll(".filter-btn");
  const caseStudies = document.querySelectorAll(".case-study");

  if (filterBtns.length > 0 && caseStudies.length > 0) {
    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const filter = btn.dataset.filter;

        filterBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");

        caseStudies.forEach((card) => {
          const categories = (card.dataset.categories || "").split(" ");
          const matches = filter === "all" || categories.includes(filter);
          card.classList.toggle("is-hidden", !matches);
        });
      });
    });
  }

  // 3. Interactive 3D Geodesic Wireframe & Point Cloud (index.html)
  const canvas = document.getElementById("hero-3d-canvas");
  if (canvas) {
    initHero3D(canvas);
  }

  // 4. Horizontal "More Projects" Carousel Controls (index.html)
  const carousel = document.getElementById("more-carousel");
  const prevBtn = document.getElementById("more-prev");
  const nextBtn = document.getElementById("more-next");

  if (carousel && prevBtn && nextBtn) {
    const step = 304;
    prevBtn.addEventListener("click", () => {
      carousel.scrollBy({ left: -step, behavior: "smooth" });
    });
    nextBtn.addEventListener("click", () => {
      carousel.scrollBy({ left: step, behavior: "smooth" });
    });
  }

  // 5. Navbar Active Underline Scroll-Spy (index.html)
  initNavScrollSpy(navLinks);
});

function initNavScrollSpy(navLinks) {
  if (!navLinks) return;
  const experienceEl = document.getElementById("experience");
  const stackEl = document.getElementById("stack");
  const contactEl = document.getElementById("contact");
  if (!experienceEl || !stackEl || !contactEl) return;

  const links = {
    overview: navLinks.querySelector('a[href="index.html"]'),
    experience: navLinks.querySelector('a[href="#experience"]'),
    stack: navLinks.querySelector('a[href="#stack"]'),
    contact: navLinks.querySelector('a[href="#contact"]'),
  };

  const setActive = (key) => {
    navLinks.querySelectorAll("a").forEach((a) => a.classList.remove("active"));
    if (links[key]) links[key].classList.add("active");
  };

  let clickedContact = false;
  if (links.contact) {
    links.contact.addEventListener("click", () => {
      clickedContact = true;
      setActive("contact");
    });
  }
  [links.overview, links.experience, links.stack].forEach((link) => {
    if (link) {
      link.addEventListener("click", () => {
        clickedContact = false;
      });
    }
  });

  const update = () => {
    const offset = 120;
    const stackTop = stackEl.getBoundingClientRect().top;
    const expTop = experienceEl.getBoundingClientRect().top;
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;

    if (clickedContact) {
      if (stackTop > offset) {
        clickedContact = false;
      } else {
        setActive("contact");
        return;
      }
    }

    if (stackTop <= offset || atBottom) {
      setActive("stack");
    } else if (expTop <= offset) {
      setActive("experience");
    } else {
      setActive("overview");
    }
  };

  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("hashchange", update);
  update();
}

function initHero3D(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Build subdivided icosahedron (geodesic mesh)
  const t = (1 + Math.sqrt(5)) / 2;
  const rawVerts = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];

  const normalize = ([x, y, z]) => {
    const len = Math.hypot(x, y, z);
    return [x / len, y / len, z / len];
  };

  let vertices = rawVerts.map(normalize);
  let faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];

  // Subdivide once for a crisp 42-vertex geodesic sphere
  const midpointCache = new Map();
  const getMidpoint = (i1, i2) => {
    const key = i1 < i2 ? `${i1}_${i2}` : `${i2}_${i1}`;
    if (midpointCache.has(key)) return midpointCache.get(key);
    const v1 = vertices[i1];
    const v2 = vertices[i2];
    const mid = normalize([(v1[0] + v2[0]) / 2, (v1[1] + v2[1]) / 2, (v1[2] + v2[2]) / 2]);
    const idx = vertices.length;
    vertices.push(mid);
    midpointCache.set(key, idx);
    return idx;
  };

  const subFaces = [];
  for (const [a, b, c] of faces) {
    const ab = getMidpoint(a, b);
    const bc = getMidpoint(b, c);
    const ca = getMidpoint(c, a);
    subFaces.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
  }
  faces = subFaces;

  // Extract unique edges
  const edgeSet = new Set();
  const edges = [];
  for (const [a, b, c] of faces) {
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const key = u < v ? `${u}_${v}` : `${v}_${u}`;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        edges.push([u, v]);
      }
    }
  }

  // Outer Fibonacci point cloud shell
  const cloudCount = 110;
  const cloudPoints = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const palette = ["#234b6e", "#c2593f", "#4f7165"];
  for (let i = 0; i < cloudCount; i++) {
    const y = 1 - (i / (cloudCount - 1)) * 2;
    const radiusAtY = Math.sqrt(1 - y * y);
    const theta = goldenAngle * i;
    const r = 1.24 + (i % 5) * 0.03;
    cloudPoints.push({
      x: Math.cos(theta) * radiusAtY * r,
      y: y * r,
      z: Math.sin(theta) * radiusAtY * r,
      color: palette[i % palette.length],
    });
  }

  // Sizing for HiDPI
  let width = 0;
  let height = 0;
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  // Steady calm rotation
  let angleY = 0.4;
  const angleX = 0.28;

  const project = (x, y, z, rx, ry) => {
    // Rotate around Y
    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;

    // Rotate around X
    const cosX = Math.cos(rx);
    const sinX = Math.sin(rx);
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    const fov = 3.6;
    const scale = fov / (fov + z2);
    const radius = Math.min(width, height) * 0.31;
    return {
      sx: width / 2 + x1 * radius * scale,
      sy: height / 2 + y2 * radius * scale,
      z: z2,
      scale,
    };
  };

  const draw = () => {
    ctx.clearRect(0, 0, width, height);

    if (!prefersReducedMotion) {
      angleY += 0.0028;
    }

    const rx = angleX;
    const ry = angleY;

    // Project geodesic vertices
    const projVerts = vertices.map(([x, y, z]) => project(x, y, z, rx, ry));

    // Draw wireframe edges (depth-shaded)
    ctx.lineWidth = 1;
    for (const [u, v] of edges) {
      const p1 = projVerts[u];
      const p2 = projVerts[v];
      const avgZ = (p1.z + p2.z) / 2;
      const alpha = Math.max(0.08, Math.min(0.42, 0.25 - avgZ * 0.16));
      ctx.strokeStyle = `rgba(24, 25, 27, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.stroke();
    }

    // Draw geodesic vertices
    for (let i = 0; i < projVerts.length; i++) {
      const p = projVerts[i];
      const alpha = Math.max(0.25, Math.min(0.9, 0.58 - p.z * 0.3));
      ctx.fillStyle = i % 3 === 0 ? `rgba(194, 89, 63, ${alpha.toFixed(3)})` : `rgba(35, 75, 110, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, 2.2 * p.scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw outer point cloud shell
    const projCloud = cloudPoints.map((pt) => ({
      ...project(pt.x, pt.y, pt.z, rx * 0.85, -ry * 0.65),
      color: pt.color,
    }));
    projCloud.sort((a, b) => b.z - a.z);

    for (const p of projCloud) {
      const alpha = Math.max(0.18, Math.min(0.85, 0.52 - p.z * 0.28));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, 1.8 * p.scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (!prefersReducedMotion) {
      requestAnimationFrame(draw);
    }
  };

  draw();
}
