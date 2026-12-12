const regionsEl = document.getElementById("regions");
const cardsEl = document.getElementById("cards");
const statusEl = document.getElementById("status");

let data = { regions: [], places: [] };

function isSafeUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function makeCard(place) {
  const card = document.createElement("article");
  card.className = "card";

  const kind = document.createElement("span");
  kind.className = "kind";
  kind.textContent = place.kind;

  const title = document.createElement("h2");
  title.textContent = place.name;

  const desc = document.createElement("p");
  desc.className = "desc";
  desc.textContent = place.desc;

  card.append(kind, title, desc);

  if (isSafeUrl(place.source)) {
    const link = document.createElement("a");
    link.href = place.source;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "자세히 보기 →";
    card.append(link);
  }
  return card;
}

function showRegion(region) {
  document.querySelectorAll(".region-btn").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.region === region));
  });

  const places = data.places.filter((p) => p.region === region);
  cardsEl.replaceChildren(...places.map(makeCard));
  statusEl.textContent = places.length
    ? `${region}에서 갈 만한 곳 ${places.length}곳`
    : `${region}은(는) 아직 준비 중이에요. 곧 채워질 예정입니다!`;
}

function renderRegions() {
  data.regions.forEach((region) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "region-btn";
    btn.dataset.region = region;
    btn.textContent = region;
    btn.setAttribute("aria-pressed", "false");
    btn.addEventListener("click", () => showRegion(region));
    regionsEl.append(btn);
  });
}

async function init() {
  statusEl.textContent = "불러오는 중...";
  try {
    const res = await fetch("data/places.json");
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
    renderRegions();
    statusEl.textContent = "지역을 골라 보세요!";
  } catch {
    statusEl.textContent = "데이터를 불러오지 못했어요. 로컬 웹 서버로 열어 주세요.";
  }
}

init();
