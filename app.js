/* ==========================================================================
   ATLAS VIRTUAL - APP.JS (MENU, CMS SYNC & ANIMATIONS)
   ========================================================================== */

document.addEventListener("DOMContentLoaded", function () {
    const menuHTML = `
    <div class="menu-overlay" id="menuOverlay" onclick="toggleMenu()"></div>
    <nav class="side-menu" id="sideMenu">
        <div class="menu-header">
            <div style="display: flex; align-items: center; gap: 0.6rem;">
                <img src="https://res.cloudinary.com/dsfwafyc2/image/upload/v1783704335/Picsart_26-07-09_09-13-49-532_cerqdw.png" alt="Atlas Virtual Logo" style="height: 30px; object-fit: contain;">
                <span style="font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 800; font-size: 1.05rem; color: #14213D; letter-spacing: 0.4px;">Atlas Virtual</span>
            </div>
            <button class="close-menu" onclick="toggleMenu()" aria-label="Close Menu"><i class="fa-solid fa-xmark"></i></button>
        </div>

        <div class="menu-links">
            <a href="index.html" class="menu-item">Home</a>

            <div class="menu-item" onclick="toggleDropdown('aboutDropdown', this)">
                About Us <i class="fa-solid fa-chevron-down"></i>
            </div>
            <div class="menu-dropdown-content" id="aboutDropdown">
                <a href="about.html" class="menu-subitem">About Us</a>
                <a href="staff.html" class="menu-subitem">Staff</a>
            </div>

            <div class="menu-item" onclick="toggleDropdown('opsDropdown', this)">
                Operations <i class="fa-solid fa-chevron-down"></i>
            </div>
            <div class="menu-dropdown-content" id="opsDropdown">
                <a href="fleet.html" class="menu-subitem">Fleet</a>
                <a href="event.html" class="menu-subitem">Events</a>
                <a href="routes.html" class="menu-subitem">Routes</a>
                <a href="rank.html" class="menu-subitem">Ranks</a>
            </div>

            <a href="training.html" class="menu-item">Training</a>
            <a href="changelog.html" class="menu-item">Change Log</a>
            <a href="apply.html" class="menu-item">Apply</a>
        </div>

        <div class="menu-footer-card" style="display: flex; flex-direction: column; gap: 0.45rem; text-align: center; margin: 1rem; padding: 0.85rem; border: 1px solid rgba(252, 163, 17, 0.45); border-left: 4px solid #FCA311; border-radius: 12px; background: rgba(20, 33, 61, 0.92); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); box-shadow: 0 6px 18px rgba(0, 0, 0, 0.18);">
            <div style="display: flex; flex-direction: column; align-items: center; gap: 0.15rem;">
                <span style="font-family: 'Space Grotesk', sans-serif; font-size: 0.55rem; color: #CBD5E1; text-transform: uppercase; letter-spacing: 1px;">Powered by METUPOLO</span>
                <div style="display: flex; align-items: baseline; gap: 0.35rem;">
                    <span style="font-family: 'Inter', sans-serif; font-size: 0.6rem; color: #E2E8F0; text-transform: uppercase; letter-spacing: 1px;">Developed By</span>
                    <span style="font-family: 'Great Vibes', cursive; font-size: 1.35rem; color: #FCA311; line-height: 1;">Rox</span>
                </div>
            </div>
            <a href="https://community.infiniteflight.com/u/ravikumar" style="background: #FCA311; color: #14213D; padding: 0.45rem 0.9rem; border-radius: 50px; text-decoration: none; font-size: 0.78rem; font-weight: 700; display: inline-block; margin-top: 0.2rem;" target="_blank" rel="noopener noreferrer">IFC Profile</a>
        </div>
    </nav>
    `;

    if (!document.getElementById("sideMenu")) {
        document.body.insertAdjacentHTML("afterbegin", menuHTML);
    }

    const revealElements = document.querySelectorAll(".reveal-on-scroll");
    revealElements.forEach((el) => el.classList.add("visible"));

    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("visible");
                    }
                });
            },
            { root: null, rootMargin: "0px", threshold: 0.05 }
        );
        revealElements.forEach((el) => observer.observe(el));
    }

    const path = (window.location.pathname || "").toLowerCase();
    const isExcludedPage =
        path.endsWith("/index.html") ||
        path === "/" ||
        path.endsWith("/apply.html") ||
        path.endsWith("/apply_2.html");

    if (!isExcludedPage) {
        syncStaffRosterIfPresent();
        syncEventsAndNewsIfPresent();
    }
});

async function syncStaffRosterIfPresent() {
    const grid = document.getElementById("staff-roster");
    if (!grid) return;
    try {
        const res = await fetch("/api/cms?resource=staff");
        if (!res.ok) return;
        const data = await res.json();
        const list = Array.isArray(data.staff) ? data.staff : [];
        if (!list.length) return;

        grid.innerHTML = list
            .map((member) => {
                const ifcUser = String(member.ifc_name || "").replace(/^@/, "");
                const profileUrl = `https://community.infiniteflight.com/u/${encodeURIComponent(ifcUser)}`;
                return `
                <div class="staff-card glass-panel">
                    <div class="staff-header">
                        <div class="staff-avatar">
                            ${
                                member.avatar_url
                                    ? `<img src="${member.avatar_url}" alt="${member.name}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">`
                                    : `<i class="fa-solid fa-user-tie"></i>`
                            }
                        </div>
                        <div class="staff-info">
                            <h3 class="staff-name">${member.name}</h3>
                            <h4 class="staff-role text-gold">${member.role}</h4>
                            <span class="staff-id">${member.callsign}</span>
                        </div>
                    </div>
                    <div class="staff-body">
                        <p class="staff-desc">${member.description}</p>
                    </div>
                    <div class="staff-footer">
                        <a href="${profileUrl}" target="_blank" rel="noopener noreferrer" class="btn-dark-glass staff-ifc-btn">
                            <i class="fa-brands fa-discourse"></i> IFC Profile
                        </a>
                    </div>
                </div>`;
            })
            .join("");
    } catch {}
}

async function syncEventsAndNewsIfPresent() {
    const eventsContainer = document.getElementById("events-container");
    const newsContainer = document.getElementById("news-container");
    if (!eventsContainer && !newsContainer) return;

    try {
        const res = await fetch("/api/cms?resource=events_news");
        if (!res.ok) return;
        const data = await res.json();

        if (eventsContainer && Array.isArray(data.events) && data.events.length) {
            eventsContainer.innerHTML = data.events
                .map((ev) => `
                <div class="event-card glass-panel">
                    <div class="event-banner-wrapper">
                        <img src="${ev.banner_url}" alt="${ev.title}">
                    </div>
                    <h3 class="event-title">${ev.title}</h3>
                    <div class="event-details-grid">
                        <div class="event-detail-box"><i class="fa-regular fa-calendar"></i> <span>${ev.event_date}</span></div>
                        <div class="event-detail-box"><i class="fa-regular fa-clock"></i> <span>${ev.event_time || "00:00Z"}</span></div>
                        <div class="event-detail-box"><i class="fa-solid fa-plane-departure"></i> <span>${ev.event_type || "Cargo Run"}</span></div>
                        <div class="event-detail-box"><i class="fa-solid fa-server"></i> <span>${ev.server_name || "Expert Server"}</span></div>
                    </div>
                    <p class="event-desc">${ev.description}</p>
                    ${
                        ev.details_url
                            ? `<a href="${ev.details_url}" target="_blank" rel="noopener noreferrer" class="btn-primary glass-btn" style="max-width: 220px; margin-top: 0.5rem;">See event details <i class="fa-solid fa-arrow-right"></i></a>`
                            : ""
                    }
                </div>`)
                .join("");
        }

        if (newsContainer && Array.isArray(data.news) && data.news.length) {
            newsContainer.innerHTML = data.news
                .map((n) => `
                <div class="news-card glass-panel">
                    <div class="news-banner-wrapper">
                        <img src="${n.banner_url}" alt="${n.title}">
                    </div>
                    <h3 class="news-title">${n.title}</h3>
                    <p class="news-desc">${n.description}</p>
                </div>`)
                .join("");
        }
    } catch {}
}

function toggleMenu() {
    const menu = document.getElementById("sideMenu");
    const overlay = document.getElementById("menuOverlay");
    if (menu) menu.classList.toggle("open");
    if (overlay) overlay.classList.toggle("active");
}

function toggleDropdown(id, element) {
    const content = document.getElementById(id);
    const icon = element ? element.querySelector(".fa-chevron-down") : null;
    if (!content) return;

    const isOpen = content.classList.contains("open");
    content.classList.toggle("open", !isOpen);
    if (element) element.classList.toggle("active-toggle", !isOpen);
    if (icon) icon.style.transform = isOpen ? "rotate(0deg)" : "rotate(180deg)";
}

if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
}
