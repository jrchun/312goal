# 도트 사람 캐릭터

128×128 도트 사람 캐릭터. 포즈·머리 스타일·머리색·피부톤을 골라 조합한다. **아직 어느 화면에서도 쓰지 않는다**(재료만 들어와 있음).

## 파일

- `assets/people/people.json`: 그림 묶음 하나(약 50KB). 직접 고치지 않는다.
- `src/lib/people.ts`: 조합 코드. 화면에서는 이것만 쓴다.

## 쓰는 법

```ts
import { personDataUrl, POSES, HAIR_STYLES, HAIR_COLORS, SKIN_TONES } from '../lib/people';

const uri = personDataUrl({ pose: 'yoga', hair: 'f_bob', hairColor: 'pink', skin: 'tan' }, 3); // 384×384
<Image source={{ uri }} style={{ width: 384, height: 384 }} />
```

- 고를 수 있는 것: `POSES`(기본 서기 + 근력 strength·요가 yoga(나무 자세)·러닝 running·홈트 hometraining(팔짱 끼고 맨몸 스쿼트)), `HAIR_STYLES`(민머리 + 6종), `HAIR_COLORS`(9색), `SKIN_TONES`(5톤). 각 항목에 `id`·`label`(한글), 색은 `swatch`.
- 키울 때는 **정수 배율(2, 3, 4…)만**. 1.5배처럼 키우면 도트가 뭉개진다. 웹 CSS로 키우면 `image-rendering: pixelated`.
- `personDataUrl`은 웹 canvas가 필요하다(앱 native에선 null). 픽셀만 필요하면 `personPixels`(플랫폼 무관).

## 포즈

- 포즈마다 몸 그림 + "머리보다 앞에 그릴 부분"(든 팔·바벨 등) + 머리 위치 이동량이 들어 있다. 머리 스타일은 서 있는 몸 기준 한 벌을 옮겨서 쓴다.
- 표정은 모든 포즈가 같은 차분한 얼굴(포즈별 표정은 없음). 러닝은 머리 스타일이 맞도록 정면으로 달리는 모습.

## 그림이 만들어지는 곳

- 원본 생성·후처리는 맥미니 imagegen 저장소의 `pixel-gen/people/`(FLUX.2 klein으로 1024 생성 → 기본 몸 격자로 128px).
- 그림은 색 대신 "재질"(외곽선·피부 명암 5단계·머리 명암 3단계)로 저장돼 있어서, 색은 `people.json`의 팔레트로 바뀐다.
- 새 부위(옷 등)가 추가되면 거기서 `python3 export.py`로 `people.json`을 다시 만들어 이 폴더에 덮어쓴다.
