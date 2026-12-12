"""data/places.json의 필수 필드, indoor 타입, image 유효성을 검사한다."""

import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "places.json"
IMAGE_EXTS = {".svg", ".png", ".jpg", ".jpeg", ".webp"}
USER_AGENT = "weekend-places-validator/1.0 (+https://github.com/solomonno/weekend-places)"


def check_remote_image(url: str) -> str | None:
    """외부 image URL이 실제 이미지로 열리는지 확인한다."""
    headers = {"User-Agent": USER_AGENT}
    for method in ("HEAD", "GET"):
        for attempt in range(3):
            req = urllib.request.Request(url, method=method, headers=headers)
            try:
                with urllib.request.urlopen(req, timeout=10) as resp:
                    status = resp.getcode()
                    ctype = (resp.headers.get("Content-Type") or "").lower()
                    if 200 <= status < 300 and ctype.startswith("image/"):
                        return None
                    if method == "HEAD" and status == 405:
                        break
                    return f"응답 상태({status}) 또는 Content-Type({ctype!r})이 이미지가 아님"
            except urllib.error.HTTPError as e:
                if e.code == 429 and attempt < 2:
                    time.sleep(2 * (attempt + 1))
                    continue
                if method == "HEAD" and e.code in (403, 405):
                    break
                return f"HTTP 오류 {e.code}"
            except Exception as e:
                return f"요청 실패: {e}"
    return "이미지 확인 실패"


def check_local_image(rel_path: str) -> str | None:
    """저장소 내 로컬 이미지 파일이 존재하고 올바른 형식인지 확인한다."""
    target = (ROOT / rel_path).resolve()
    if not str(target).startswith(str(ROOT) + "/"):
        return "저장소 밖의 경로"
    if not target.is_file():
        return f"파일 없음: {rel_path}"
    if target.suffix.lower() not in IMAGE_EXTS:
        return f"지원하지 않는 이미지 확장자: {target.suffix}"
    if target.suffix.lower() == ".svg":
        content = target.read_text(encoding="utf-8", errors="ignore")
        if "<svg" not in content:
            return f"유효한 SVG가 아님: {rel_path}"
    return None


def main() -> int:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    places = data.get("places", [])
    errors: list[str] = []

    for idx, place in enumerate(places):
        label = place.get("name") or f"#{idx}"
        for field in ("region", "name", "desc"):
            val = place.get(field)
            if not isinstance(val, str) or not val.strip():
                errors.append(f"[{label}] '{field}' 필드가 없거나 비어 있음")

        indoor = place.get("indoor")
        if not isinstance(indoor, bool):
            errors.append(f"[{label}] 'indoor'가 true/false가 아님 (현재 값: {indoor!r})")

        image = place.get("image")
        if not isinstance(image, str) or not image.strip():
            errors.append(f"[{label}] 'image' 주소가 없거나 비어 있음")
        elif image.startswith(("http://", "https://")):
            err = check_remote_image(image)
            if err:
                errors.append(f"[{label}] image 열기 실패 ({image}): {err}")
        else:
            err = check_local_image(image)
            if err:
                errors.append(f"[{label}] 로컬 image 확인 실패 ({image}): {err}")

        restaurants = place.get("restaurants")
        if not isinstance(restaurants, list) or len(restaurants) == 0:
            errors.append(f"[{label}] 'restaurants'가 1개 이상의 목록이 아님")
        else:
            for r_idx, item in enumerate(restaurants):
                if not isinstance(item, dict):
                    errors.append(f"[{label}] restaurants[{r_idx}] 형식이 올바르지 않음")
                    continue
                for r_field in ("name", "menu"):
                    r_val = item.get(r_field)
                    if not isinstance(r_val, str) or not r_val.strip():
                        errors.append(f"[{label}] restaurants[{r_idx}].{r_field}가 비어 있음")
                r_url = item.get("url")
                if not isinstance(r_url, str) or not r_url.startswith("https://"):
                    errors.append(f"[{label}] restaurants[{r_idx}].url이 https:// 주소가 아님")

    if errors:
        print(f"검사 실패 ({len(errors)}건):")
        for err in errors:
            print(f"  - {err}")
        return 1

    print(f"검사 통과! 총 {len(places)}개 장소 모두 정상입니다.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
