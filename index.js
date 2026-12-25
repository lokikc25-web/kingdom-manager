import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://ewtwwdqyswsurtjrxyqc.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_o5AAZuEz4Yrzy5gcXr5swg_ZQ1WDcAj";

const tabContents = document.querySelectorAll(".tab-content");
const navigationButtons = document.querySelectorAll(".nav-btn");

const titlesTabContainer = document.getElementById("titlesBody");
const eventsTabContainer = document.getElementById("eventsBody");
const playersTabContainer = document.getElementById("playersBody");
const rotationTabContainer = document.getElementById("rotationBody");
const mvpStatsBody = document.getElementById("mvpStatsBody");

const weekTab = document.getElementById("week");
const titlesTab = document.getElementById("titles");
const playersPriorityTab = document.getElementById("players-priority");
const allianceRotationTab = document.getElementById("alliance-rotation");

const titlesSearchInput = document.getElementById("titlesSearch");
const playersSearchInput = document.getElementById("playersSearch");
const allianceSelect = document.getElementById("allianceFilterSelect");

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function populateAllianceOptions() {
  if (!allianceSelect) return;

  // Wyciągamy unikalne tagi sojuszy z kolejki (np. ['RED', 'HOT', 'TOP'])
  const alliances = [
    ...new Set(earlWaitlist.map((p) => p.alliance).filter(Boolean)),
  ].sort();

  allianceSelect.innerHTML =
    `<option value="ALL">ALL</option>` +
    alliances.map((tag) => `<option value="${tag}">[${tag}]</option>`).join("");
}
function updateNextEarlCard() {
  const selectedAlliance = allianceSelect ? allianceSelect.value : "ALL";

  // Filtrujemy kolejkę (która jest już posortowana przez Supabase według Tieru i czasu oczekiwania!)
  const candidates =
    selectedAlliance === "ALL"
      ? earlWaitlist
      : earlWaitlist.filter((p) => p.alliance === selectedAlliance);

  // Bierzemy pierwszą osobę, która NIE ma teraz aktywnego tytułu (days_without_earl > 0 lub null)
  const nextPlayer = candidates.find(
    (p) => p.days_without_earl === null || p.days_without_earl > 0,
  );

  document.getElementById("statNextEarl").textContent = nextPlayer
    ? `[${nextPlayer.alliance}] ${nextPlayer.player_name}`
    : "All have active titles";
}

document.addEventListener("click", (e) => {
  // Sprawdzamy, czy kliknięto wewnątrz wiersza <tr> w ciele tabeli <tbody>
  const row = e.target.closest("tbody tr");
  if (!row) return;

  // Przełączamy klasę .expanded na klikniętym wierszu
  row.classList.toggle("expanded");
});
const giftCodesList = document.getElementById("giftCodesList");

let giftCodes = []; // nowa zmienna na górze pliku
let weeklyEvents = [];
let activeTitles = [];
let earlWaitlist = [];
let allianceRotation = [];
let allianceMvpStats = [];

function startUtcClock() {
  const clockEl = document.getElementById("utcClock");
  if (!clockEl) return;

  const updateClock = () => {
    const now = new Date();
    // Wyciągamy czysty czas UTC (standardowy czas w King's Choice na serwerach EU/NA)
    const utcTime = now.toISOString().slice(11, 19);
    clockEl.textContent = utcTime;
  };

  updateClock();
  setInterval(updateClock, 1000);
}

function updateHeaderStats() {
  const activeEventsCount = weeklyEvents.filter(
    (ev) => ev.status.toLowerCase() === "ongoing",
  ).length;

  const eligibleCount = activeTitles.filter((t) => t.is_eligible).length;

  document.getElementById("statActiveEvents").textContent = activeEventsCount;
  document.getElementById("statEligiblePlayers").textContent = eligibleCount;

  populateAllianceOptions();
  updateNextEarlCard();
}

if (allianceSelect) {
  allianceSelect.addEventListener("change", updateNextEarlCard);
}
// Uruchamiamy zegar od razu przy starcie strony
startUtcClock();

// 2. Pobieranie wszystkich 4 tabel/widoków jednocześnie przy starcie aplikacji
async function loadKingdomData() {
  try {
    const [eventsRes, titlesRes, waitlistRes, rotationRes, mvpRes, codesRes] =
      await Promise.all([
        supabase
          .from("weekly_events")
          .select("*")
          .order("id", { ascending: true }),
        supabase.from("titles_with_status").select("*"),
        supabase.from("earl_waitlist").select("*"),
        supabase
          .from("alliance_rotation")
          .select("*")
          .order("id", { ascending: true }),
        supabase.from("alliance_mvp_stats").select("*"),
        supabase
          .from("gift_codes")
          .select("*")
          .eq("is_active", true)
          .order("created_at", { ascending: false }),
      ]);

    if (eventsRes.error) throw eventsRes.error;
    if (titlesRes.error) throw titlesRes.error;
    if (waitlistRes.error) throw waitlistRes.error;
    if (rotationRes.error) throw rotationRes.error;
    if (mvpRes.error) throw mvpRes.error;
    if (codesRes.error) throw codesRes.error;

    weeklyEvents = eventsRes.data;
    activeTitles = titlesRes.data;
    earlWaitlist = waitlistRes.data;
    allianceRotation = rotationRes.data;
    allianceMvpStats = mvpRes.data;
    giftCodes = codesRes.data;

    const initialTab = window.location.hash.replace("#", "") || "current-week";
    updateHeaderStats();
    navigate(initialTab);
  } catch (error) {
    console.error("Błąd pobierania danych z Supabase:", error.message);
  }
}

// Uruchomienie przy załadowaniu skryptu
loadKingdomData();

// 1. Filtrowanie tabeli Active Titles
if (titlesSearchInput) {
  titlesSearchInput.addEventListener("input", (e) => {
    const query = e.target.value.toLowerCase().trim();

    const filtered = activeTitles.filter(
      (item) =>
        item.player_name.toLowerCase().includes(query) ||
        item.alliance.toLowerCase().includes(query) ||
        item.title.toLowerCase().includes(query),
    );

    titlesTabContainer.innerHTML = filtered.map(createTitleRow).join("");
  });
}

// 2. Filtrowanie tabeli Earl+ Waitlist
if (playersSearchInput) {
  playersSearchInput.addEventListener("input", (e) => {
    const query = e.target.value.toLowerCase().trim();

    const filtered = earlWaitlist.filter(
      (player) =>
        player.player_name.toLowerCase().includes(query) ||
        player.alliance.toLowerCase().includes(query),
    );

    playersTabContainer.innerHTML = filtered.map(createPlayerRow).join("");
  });
}

function getCategoryBadgeClass(category) {
  const normalized = category.toLowerCase();

  if (normalized.includes("cross-server") || normalized.includes("cs ")) {
    return "pill-purple"; // Wydarzenia międzyserwerowe (np. "Cross-Server / Open")
  }
  if (normalized.includes("call-out")) {
    return "pill-red"; // Zarezerwowane dla 1 kandydata
  }
  if (normalized.includes("open") || normalized.includes("server")) {
    return "pill-green"; // Lokalne otwarte wydarzenia serwerowe
  }
  return "pill-blue"; // Domyślnie dla Alliance Rotation
}

function createEventRow({
  date_window,
  name,
  category,
  nominated_candidates,
  status,
}) {
  const badgeClass = getCategoryBadgeClass(category);
  const normalizedStatus = status.toLowerCase();

  let statusClass = "pill-blue";
  let rowStateClass = "row-upcoming"; // Domyślny niebieski pasek

  if (normalizedStatus === "ongoing") {
    statusClass = "pill-green";
    rowStateClass = "row-ongoing"; // Zielony pasek
  } else if (normalizedStatus === "finished") {
    statusClass = "pill-red";
    rowStateClass = "row-finished"; // Czerwony pasek + przygaszenie
  }

  const candidateLabel =
    normalizedStatus === "finished" ? "Winner" : "Candidate(s)";

  return `
    <tr class="${rowStateClass}">
      <td data-label="Date">${date_window}</td>
      <td data-label="Event" class="card-main"><strong>${name}</strong>  <span class="mobile-event-cat">${category}</span></td>
    
      <td data-label="Category"><span class="pill ${badgeClass}">${category}</span></td>
      <td data-label="${candidateLabel}">${nominated_candidates}</td>
      <td data-label="Status" class="card-status"><span class="pill ${statusClass}">${status}</span></td>
    </tr>
  `;
}

function createTitleRow({
  player_name,
  alliance,
  title,
  won_in_event,
  date_won,
  expiration_date,
  days_left,
  is_eligible,
  total_wins,
}) {
  const statusBadge = is_eligible
    ? `<span class="pill pill-green">YES (${days_left}d left)</span>`
    : `<span class="pill pill-red">NO (${days_left}d left)</span>`;

  return `
    <tr class="${is_eligible ? "row-ongoing" : ""}">
     <td data-label="Player Name" class="card-main"><strong>${player_name}</strong></td>
      <td data-label="Alliance">[${alliance}]</td>
      <td data-label="Current / Last Title">${title}</td>
      <td data-label="Won In Event">${won_in_event || "—"}</td>
      <td data-label="Date Activated">${date_won}</td>
      <td data-label="Expiration (+30d)">${expiration_date}</td>
      <td data-label="Total Wins">${total_wins}</td>
     <td data-label="Eligible for New?" class="card-status">${statusBadge}</td>
    </tr>
  `;
}
function createPlayerRow(player, index) {
  // UWAGA NA PODKREŚLNIKI (_) – muszą być identyczne jak kolumny w widoku SQL!
  const tierBadges = {
    1: `<span class="pill pill-green">Tier 1 (Core)</span>`,
    2: `<span class="pill pill-blue">Tier 2 (Active)</span>`,
    3: `<span class="pill pill-yellow">Tier 3 (Casual)</span>`,
  };
  const tierBadge = tierBadges[player.priority_tier] || tierBadges[2];
  const {
    player_name,
    alliance,
    last_earl_title,
    last_earl_date,
    days_without_earl,
  } = player;

  let statusBadge = "";

  if (days_without_earl === null || days_without_earl === undefined) {
    statusBadge = `<span class="pill pill-red">Never (Highest Priority)</span>`;
  } else if (days_without_earl <= 0) {
    statusBadge = `<span class="pill pill-blue">Active (${Math.abs(days_without_earl)}d left)</span>`;
  } else if (days_without_earl >= 30) {
    statusBadge = `<span class="pill pill-green">${days_without_earl} days</span>`;
  } else {
    statusBadge = `<span class="pill pill-yellow">${days_without_earl} days</span>`;
  }

  return `
    <tr>
     <td data-label="Rank">#${index + 1}</td>
      <td data-label="Player Name" class="card-main"><strong>${player_name}</strong></td>
      <td data-label="Alliance">[${alliance}]</td>
      <td data-label="Last Earl+ Title">${last_earl_title || "None"}</td>
      <td data-label="Last Earl+ Date">${last_earl_date || "—"}</td>
     <td data-label="Days Without Earl+" class="card-status">${statusBadge}</td>
     <td data-label="Activity Tier">${tierBadge}</td>
    </tr>
  `;
}
function createRotationRow({
  event_name,
  rotation_order,
  current_turn_alliance,
  next_turn_alliance,
  last_mvp_player,
}) {
  return `
    <tr>
      <td data-label="Team Event" class="card-main"><strong>${event_name}</strong></td>
      <td data-label="Full Rotation Order">${rotation_order}</td>
      <td data-label="Current Turn" class="card-status"><span class="pill pill-green">${current_turn_alliance}</span></td>
      <td data-label="Next in Line"><span class="pill pill-yellow">${next_turn_alliance}</span></td>
      <td data-label="Last MVP Winner">${last_mvp_player || "—"}</td>
    </tr>
  `;
}
function createMvpStatsRow({
  player_name,
  alliance,
  mvp_with_earl,
  mvp_without_earl,
  total_mvp,
}) {
  return `
    <tr>
      <td data-label="Player Name" class="card-main"><strong>${player_name}</strong></td>
      <td data-label="Alliance">[${alliance}]</td>
      <td data-label="MVP + Earl+"><span class="pill pill-green">${mvp_with_earl}</span></td>
      <td data-label="MVP (No Title)"><span class="pill pill-yellow">${mvp_without_earl}</span></td>
      <td data-label="Total MVPs" class="card-status"><strong>${total_mvp}</strong></td>
    </tr>
  `;
}

function renderTable(tableBody, html, activeSection) {
  if (tableBody && html !== null) {
    tableBody.innerHTML = html;
  }
  tabContents.forEach((tab) => tab.classList.remove("active"));
  activeSection.classList.add("active");
}

const tabRoutes = {
  "current-week": () => {
    const html = weeklyEvents.map(createEventRow).join("");
    renderTable(eventsTabContainer, html, weekTab);
  },
  "active-titles": () => {
    const html = activeTitles.map(createTitleRow).join("");
    renderTable(titlesTabContainer, html, titlesTab);
  },
  "players-priority": () => {
    const html = earlWaitlist.map(createPlayerRow).join("");
    renderTable(playersTabContainer, html, playersPriorityTab);
  },
  "alliance-rotation": () => {
    const rotationHtml = allianceRotation.map(createRotationRow).join("");
    const mvpHtml = allianceMvpStats.map(createMvpStatsRow).join("");

    mvpStatsBody.innerHTML = mvpHtml;
    renderTable(rotationTabContainer, rotationHtml, allianceRotationTab);
  },
  "gift-codes": () => {
    const html = giftCodes.length
      ? giftCodes.map(createGiftCodeCard).join("")
      : `<p style="color: var(--muted);">No active gift codes at the moment.</p>`;
    renderTable(giftCodesList, html, document.getElementById("gift-codes"));
  },
};
function navigate(href) {
  // 1. Podświetlamy właściwy przycisk po atrybucie data-href
  navigationButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.href === href);
  });

  // 2. Uruchamiamy odpowiednią funkcję z mapy tabRoutes (lub domyślnie current-week)
  const renderRoute = tabRoutes[href] || tabRoutes["current-week"];
  renderRoute();

  // 3. Aktualizujemy adres URL
  window.history.replaceState(null, "", `#${href}`);
}

navigationButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    navigate(btn.dataset.href);
  });
});

function createGiftCodeCard({ code, rewards, expires_at }) {
  const expiryText = expires_at
    ? `Valid until: ${expires_at}`
    : "No expiration date";
  return `
    <div class="code-card">
      <div class="code-info">
        <span class="code-text">${code}</span>
        <span class="code-rewards">${rewards}</span>
        <span class="code-expiry">${expiryText}</span>
      </div>
      <button class="copy-btn" data-copy-code="${code}">Copy</button>
    </div>
  `;
}

// Obsługa kopiowania do schowka jednym kliknięciem
document.addEventListener("click", async (e) => {
  const copyBtn = e.target.closest(".copy-btn");
  if (!copyBtn) return;

  const codeToCopy = copyBtn.dataset.copyCode;
  try {
    await navigator.clipboard.writeText(codeToCopy);
    const originalText = copyBtn.textContent;
    copyBtn.textContent = "Copied! ✓";
    copyBtn.classList.add("copied");

    setTimeout(() => {
      copyBtn.textContent = originalText;
      copyBtn.classList.remove("copied");
    }, 2000);
  } catch (err) {
    console.error("Nie udało się skopiować kodu:", err);
  }
});
