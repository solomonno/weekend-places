const regionsEl = document.getElementById("regions");
const indoorToggleEl = document.getElementById("indoor-toggle");
const cardsEl = document.getElementById("cards");
const statusEl = document.getElementById("status");

// 장소가 아직 없는 지역도 지도가 해당 지역을 보여 주도록 하는 기본 위치
const REGION_VIEW = {
  서울: { center: [37.5665, 126.978], zoom: 11 },
  부산: { center: [35.1796, 129.0756], zoom: 11 },
  강릉: { center: [37.7519, 128.8761], zoom: 10 },
  대구: { center: [35.8714, 128.6014], zoom: 11 },
  제주: { center: [33.4996, 126.5312], zoom: 9 },
};
const KOREA_VIEW = { center: [36.3, 127.8], zoom: 7 };
const FALLBACK_IMAGE = "assets/placeholder.svg";

let data = { regions: [], places: [] };
let map = null;
let markerLayer = null;
let currentRegion = null;
let indoorOnly = false;
// 현재 지역의 장소 id -> { card, marker }
let entries = new Map();
let activeId = null;

function isSafeUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function isSafeImageSrc(src) {
  if (typeof src !== "string") return false;
  if (/^assets\/[a-zA-Z0-9._-]+\.(svg|png|jpg|jpeg|webp)$/i.test(src)) return true;
  try {
    return new URL(src).protocol === "https:";
  } catch {
    return false;
  }
}

function buildNearbyFoodUrl(place) {
  return `https://map.naver.com/p/search/${encodeURIComponent(`${place.region} ${place.name} 맛집`)}`;
}

function makeRestaurantsBox(place) {
  if (!Array.isArray(place.restaurants) || place.restaurants.length === 0) return null;

  const box = document.createElement("div");
  box.className = "restaurants";

  const heading = document.createElement("div");
  heading.className = "restaurants-title";
  heading.textContent = "근처 추천 맛집";

  const list = document.createElement("ul");
  list.className = "restaurant-list";

  place.restaurants.forEach((item) => {
    const li = document.createElement("li");
    const wrapper = isSafeUrl(item.url) ? document.createElement("a") : document.createElement("span");
    wrapper.className = "restaurant-link";
    if (wrapper.tagName === "A") {
      wrapper.href = item.url;
      wrapper.target = "_blank";
      wrapper.rel = "noopener noreferrer";
    }

    const rName = document.createElement("span");
    rName.className = "restaurant-name";
    rName.textContent = item.name;

    const rMenu = document.createElement("span");
    rMenu.className = "restaurant-menu";
    rMenu.textContent = item.menu;

    wrapper.append(rName, rMenu);
    li.append(wrapper);
    list.append(li);
  });

  box.append(heading, list);
  return box;
}

function hasValidCoords(p) {
  return (
    Number.isFinite(p.lat) && Number.isFinite(p.lng) &&
    p.lat >= -90 && p.lat <= 90 && p.lng >= -180 && p.lng <= 180
  );
}

function setActive(id, { scrollCard = false, openPopup = false } = {}) {
  entries.forEach((entry, key) => {
    const on = key === id;
    entry.card.classList.toggle("active", on);
    const el = entry.marker ? entry.marker.getElement() : null;
    const pin = el ? el.querySelector(".pin") : null;
    if (pin) pin.classList.toggle("active", on);
  });
  activeId = id;
  const entry = entries.get(id);
  if (!entry) return;
  if (scrollCard) entry.card.scrollIntoView({ block: "nearest", behavior: "smooth" });
  if (entry.marker && map) {
    map.flyTo(entry.marker.getLatLng(), Math.max(map.getZoom(), 14), { duration: 0.6 });
    if (openPopup) entry.marker.openPopup();
  }
}

function makeCard(place, id) {
  const card = document.createElement("article");
  card.className = "card";

  const img = document.createElement("img");
  img.className = "card-img";
  img.src = isSafeImageSrc(place.image) ? place.image : FALLBACK_IMAGE;
  img.alt = `${place.name} 사진`;
  img.loading = "lazy";
  img.decoding = "async";
  img.addEventListener("error", () => {
    if (!img.dataset.fallback) {
      img.dataset.fallback = "1";
      img.src = FALLBACK_IMAGE;
    }
  });

  const body = document.createElement("div");
  body.className = "card-body";

  const badges = document.createElement("div");
  badges.className = "badges";

  const kind = document.createElement("span");
  kind.className = "kind";
  kind.textContent = place.kind;
  badges.append(kind);

  if (place.indoor === true) {
    const indoorBadge = document.createElement("span");
    indoorBadge.className = "indoor-badge";
    indoorBadge.textContent = "실내";
    badges.append(indoorBadge);
  }

  const title = document.createElement("h2");
  title.textContent = place.name;

  const desc = document.createElement("p");
  desc.className = "desc";
  desc.textContent = place.desc;

  const actions = document.createElement("div");
  actions.className = "card-actions";

  if (hasValidCoords(place)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "card-btn";
    btn.textContent = "지도에서 보기";
    btn.addEventListener("click", () => setActive(id, { openPopup: true }));
    actions.append(btn);
  }

  if (isSafeUrl(place.source)) {
    const link = document.createElement("a");
    link.href = place.source;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "자세히 보기 →";
    actions.append(link);
  }

  const moreFood = document.createElement("a");
  moreFood.className = "more-food-link";
  moreFood.href = buildNearbyFoodUrl(place);
  moreFood.target = "_blank";
  moreFood.rel = "noopener noreferrer";
  moreFood.textContent = "근처 맛집 더 보기";
  actions.append(moreFood);

  body.append(badges, title, desc);
  const foodBox = makeRestaurantsBox(place);
  if (foodBox) body.append(foodBox);
  body.append(actions);
  card.append(img, body);
  return card;
}

function makeMarker(place, id) {
  const icon = L.divIcon({
    className: "",
    html: '<div class="pin"></div>',
    iconSize: [26, 26],
    iconAnchor: [13, 26],
    popupAnchor: [0, -26],
  });
  const marker = L.marker([place.lat, place.lng], { icon, title: place.name });

  // 팝업은 DOM 노드로 만들어 textContent로만 값을 넣음 (HTML 문자열 사용 안 함)
  const box = document.createElement("div");
  const name = document.createElement("div");
  name.className = "popup-title";
  name.textContent = place.name;
  const kind = document.createElement("div");
  kind.textContent = place.kind;
  box.append(name, kind);

  if (Array.isArray(place.restaurants) && place.restaurants.length > 0) {
    const foodBox = document.createElement("div");
    foodBox.className = "popup-food";

    const foodTitle = document.createElement("div");
    foodTitle.className = "popup-food-title";
    foodTitle.textContent = "근처 맛집";
    foodBox.append(foodTitle);

    place.restaurants.forEach((item) => {
      if (isSafeUrl(item.url)) {
        const a = document.createElement("a");
        a.href = item.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = `${item.name} (${item.menu})`;
        foodBox.append(a);
      }
    });
    box.append(foodBox);
  }

  marker.bindPopup(box);

  marker.on("click", () => setActive(id, { scrollCard: true }));
  return marker;
}

function initMap() {
  if (typeof L === "undefined") {
    statusEl.textContent = "지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요. (카드는 그대로 볼 수 있어요)";
    return;
  }
  map = L.map("map", { scrollWheelZoom: false }).setView(KOREA_VIEW.center, KOREA_VIEW.zoom);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  markerLayer = L.layerGroup().addTo(map);
}

function showRegion(region) {
  currentRegion = region;
  document.querySelectorAll(".region-btn").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.region === region));
  });

  const regionPlaces = data.places.filter((p) => p.region === region);
  const places = indoorOnly ? regionPlaces.filter((p) => p.indoor === true) : regionPlaces;
  entries = new Map();
  activeId = null;
  if (markerLayer) markerLayer.clearLayers();

  const cards = [];
  const points = [];
  places.forEach((place, i) => {
    const id = `${region}-${i}`;
    const card = makeCard(place, id);
    let marker = null;
    if (map && hasValidCoords(place)) {
      marker = makeMarker(place, id);
      marker.addTo(markerLayer);
      points.push([place.lat, place.lng]);
    }
    entries.set(id, { card, marker });
    cards.push(card);
  });
  cardsEl.replaceChildren(...cards);

  if (map) {
    if (points.length > 1) {
      map.fitBounds(points, { padding: [40, 40], maxZoom: 13 });
    } else if (points.length === 1) {
      map.setView(points[0], 13);
    } else {
      const view = REGION_VIEW[region] || KOREA_VIEW;
      map.setView(view.center, view.zoom);
    }
  }

  if (places.length > 0 && indoorOnly) {
    statusEl.textContent = `${region}의 실내 장소 ${places.length}곳 · 카드를 누르거나 지도의 핀을 눌러 보세요`;
  } else if (places.length > 0) {
    statusEl.textContent = `${region}에서 갈 만한 곳 ${places.length}곳 · 카드를 누르거나 지도의 핀을 눌러 보세요`;
  } else if (indoorOnly && regionPlaces.length > 0) {
    statusEl.textContent = `${region}에는 등록된 실내 장소가 없어요. 실내 필터를 끄면 전체 ${regionPlaces.length}곳을 볼 수 있어요!`;
  } else {
    statusEl.textContent = `${region}은(는) 아직 준비 중이에요. 곧 채워질 예정입니다!`;
  }
}

function toggleIndoor() {
  indoorOnly = !indoorOnly;
  indoorToggleEl.setAttribute("aria-pressed", String(indoorOnly));
  if (currentRegion) {
    showRegion(currentRegion);
  } else if (map) {
    statusEl.textContent = indoorOnly ? "실내 장소만 보기가 켜졌어요. 지역을 골라 보세요!" : "지역을 골라 보세요!";
  }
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
  if (indoorToggleEl) indoorToggleEl.addEventListener("click", toggleIndoor);
  initMap();
  try {
    const res = await fetch("data/places.json");
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
    renderRegions();
    if (map) statusEl.textContent = "지역을 골라 보세요!";
  } catch {
    statusEl.textContent = "데이터를 불러오지 못했어요. 로컬 웹 서버로 열어 주세요.";
  }
}

init();
