# 도트 사람 캐릭터

128×128 도트 사람 캐릭터. 포즈·머리 스타일·머리색·피부톤을 골라 조합한다. **했나요정이 이 캐릭터다**(2026-12-08~): 꾸미기는 `/mochi`, 그리는 부품은 `src/components/Mochi`(웹 `.web.tsx` canvas PNG / 앱 SVG), 설정·저장은 `src/lib/mochi.ts`.

## 파일

- `assets/people/people.json`: 그림 묶음 하나(약 230KB, 압축 전송 약 30KB). 직접 고치지 않는다.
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
- 화면 부품용: `personImage(spec, 배율, crop)`(웹, 같은 설정은 캐시) / `personSvg(spec, crop)`(앱). crop `square` = 모든 포즈가 들어가는 120×120(가로 4~123·세로 8~127), `row` = 모든 포즈가 같은 104×120(가로 12~115, 한 줄에 포즈 여러 개 세울 때. 포즈마다 따로 자르면 폭이 달라 간격이 어긋난다).

## 했나요정 저장 모양

- `profiles.mochi` = `{ "v": 2, "skin": "light", "hair": "f_bob", "hairColor": "brown", "wall": "mint" }`(200자 제한 안). `wall` = 내 벽(요정 뒤 바탕색, `theme.ts` `walls`, 없으면 기본 회색). `v`가 2가 아니면(예전 모찌 설정) 기본 캐릭터로 보이고, 홈에서 한 번 새로 만들기 화면을 띄운다(기억 이름 `mochi-intro-2`).
- 인증 운동 → 포즈: 근력 strength, 러닝 running, 요가 yoga, 홈트 hometraining. 운동이 없으면 서 있기.
- 오래 쉰 사람: `days_silent`(마지막 인증 후 지난 날, 인증이 없으면 가입일부터)가 7 이상(`AWAY_DAYS`)이면 운동과 상관없이 `lying`(엎드려 턱 괴고 발 까딱). 홈 진행 카드·내 정보 카드·그룹 순위에 쓴다. 사진 칸의 요정은 그 인증 때 운동 그대로.
- 부위가 늘면(옷 등) `Avatar`에 칸 추가 → `toAvatar`·`avatarToDb`·`AVATAR_OPTIONS`·꾸미기 화면 줄 하나·문구 두 파일.

## 포즈

- 포즈마다 몸 그림 + "머리보다 앞에 그릴 부분"(든 팔·바벨 등) + 머리 위치 이동량이 들어 있다. 머리 스타일은 서 있는 몸 기준 한 벌을 옮겨서 쓴다.
- 표정은 모든 포즈가 같은 차분한 얼굴(포즈별 표정은 없음). 러닝은 머리 스타일이 맞도록 정면으로 달리는 모습.

## 움직임

- 운동 포즈 4개에는 `frames`(몸 + 앞 부분 + 머리 위치 + 보여 줄 시간 ms)가 들어 있다. 근력 8·러닝 8·요가 8·홈트 6장. 러닝은 2026-12-13 새 영상(imagegen `motion/running_v2`, 90ms)으로 바꿈. 쉬는 중(`lying`)은 12장(영상 없이 다리만 코드로 기울임, imagegen `people/lying_motion.py`). 다리는 몸 뒤라 front에서 빼서 머리카락이 다리를 덮는다.
- 웹·토스: `personMotion`이 프레임별 픽셀을 만들고, `Mochi.web.tsx`의 `MotionCanvas`가 canvas 한 칸에 차례로 칠한다. **움직임에 긴 스프라이트 PNG + CSS transform을 쓰지 않는다**: 아이폰 사파리에서 빨강·파랑이 뒤바뀌어 피부가 파랗게 나왔다(2026-12-11). 색 데이터는 정상이었고 PC에선 재현되지 않으니, 그리는 방식을 바꾸면 아이폰 실기기로 확인한다. 높이 100px 미만의 작은 그림과 기기 "동작 줄이기"에선 멈춘 그림. 앱(native)은 아직 멈춘 그림.
- 프레임 원본: 제미나이 영상 → imagegen `people/build_motion_video.py`(러닝은 `build_motion.py`) → `export.py`.

## 그림이 만들어지는 곳

- 원본 생성·후처리는 맥미니 imagegen 저장소의 `pixel-gen/people/`(FLUX.2 klein으로 1024 생성 → 기본 몸 격자로 128px).
- 그림은 색 대신 "재질"(외곽선·피부 명암 5단계·머리 명암 3단계)로 저장돼 있어서, 색은 `people.json`의 팔레트로 바뀐다.
- 새 부위(옷 등)가 추가되면 거기서 `python3 export.py`로 `people.json`을 다시 만들어 이 폴더에 덮어쓴다.
