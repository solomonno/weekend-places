# 주말 어디갈까

> 지역을 고르면 갈 만한 곳을 카드와 지도로 보여 주는 가벼운 주말 여행 웹 앱

서버·DB 없이 HTML·CSS·JavaScript만 사용합니다. 휴대폰에서도 볼 수 있습니다.

**바로 보기: https://solomonno.github.io/weekend-places/**

## 주요 기능

- 지역 버튼(서울·부산·강릉·대구·제주)을 누르면 해당 지역의 장소를 카드로 표시
- 비 올 때 실내 장소만 골라 보는 토글 버튼 (카드와 지도 핀 동시 필터, 실내 장소에 실내 뱃지 표시)
- 카드: 사진(위키미디어 공용 자유 이용 사진, 로드 실패 시 임시 SVG 대체), 종류, 이름, 한 줄 설명, 근처 추천 맛집(대표 메뉴·네이버 지도 연결), 참고 링크("자세히 보기"·"근처 맛집 더 보기")
- 장소가 없는 지역은 "준비 중" 안내 표시
- 대표 색: KB 노란색 (`#FFBC00`, CSS 변수 하나로 화면·카드·지도 핀 색을 통일)
- 지도([Leaflet](https://leafletjs.com) 1.9.4 + OpenStreetMap 타일): 선택한 지역의 장소를 KB 노란색 핀으로 표시
  - 카드의 "지도에서 보기"를 누르면 해당 핀으로 이동, 핀을 누르면 해당 카드가 강조되고 팝업에서 근처 맛집 링크로 바로 이동 가능
  - 지도 라이브러리는 CDN에서 버전 고정 + SRI 해시로 불러옴 (버전을 올릴 땐 `index.html`의 해시도 함께 갱신)
  - 지도를 불러올 수 없는 환경(오프라인)에서도 카드는 그대로 표시

## 데이터

[data/places.json](data/places.json)에 `regions`(지역 목록)와 `places`(장소 목록)로 저장되어 있습니다.

- 장소 필드: `region`, `name`, `desc`(30자 이내 한 줄), `kind`(한 단어), `source`(참고 웹 주소), `lat`·`lng`(지도 표시용 위도·경도, 대략적인 위치), `indoor`(실내 여부 `true`/`false`), `image`(장소 이미지 주소 또는 임시 SVG 경로), `restaurants`(근처 추천 맛집 목록: `name`, `menu`, `url`)
- 영업시간·가격처럼 자주 바뀌는 정보는 넣지 않았습니다.
- 장소 사진은 위키미디어 공용의 자유 이용 허락 이미지를 사용하며, 필요 시 `assets/placeholder.svg`로 대체됩니다.
- 서울·부산·강릉 각 5곳, 대구·제주 각 6곳

## 공개 (GitHub Pages)

`main` 브랜치의 루트(`/`)를 GitHub Pages로 공개합니다. `main`에 푸시하면 1~2분 안에 자동으로 반영됩니다. 모든 경로가 상대 경로라서 `/weekend-places/` 하위 주소에서도 그대로 동작합니다.

## 자동 검사 (GitHub Actions)

PR을 올릴 때마다 `.github/workflows/validate-places.yml`이 실행되어 `data/places.json`을 자동으로 검사합니다.
- 모든 장소에 `region`, `name`, `desc`가 있는지
- `indoor`가 `true` 또는 `false`인지
- `image` 주소가 실제로 이미지로 열리는지 (또는 저장소 내 유효한 이미지 파일인지)
- `restaurants` 목록과 각 맛집의 `name`·`menu`·`https://` 주소 형식이 올바른지

## 실행 방법 (내 컴퓨터에서)

브라우저 보안 정책상 `index.html`을 더블클릭(`file://`)하면 JSON을 읽지 못합니다. 이 폴더에서 간단한 정적 서버를 띄워 주세요.

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

그다음 브라우저에서 http://127.0.0.1:8000 을 엽니다. (지도 타일과 Leaflet은 인터넷 연결이 필요합니다.)

## 폴더 구조

```text
3주차_github/
├── .github/
│   └── workflows/
│       └── validate-places.yml  # PR 시 places.json 자동 검사
├── .nojekyll        # GitHub Pages의 Jekyll 변환을 끔
├── README.md        # 프로젝트 설명
├── index.html       # 화면 뼈대
├── style.css        # 스타일(KB 노란색 테마)
├── app.js           # 지역 선택 및 카드 렌더링
├── assets/
│   └── placeholder.svg          # 이미지가 없을 때 쓰는 임시 SVG 그림
├── scripts/
│   └── validate_places.py       # places.json 검증 스크립트
└── data/
    └── places.json  # 지역·장소 데이터
```

> 모든 PR은 `validate` 자동 검사를 통과해야 `main`에 합칠 수 있습니다.
