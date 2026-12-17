# 에셋 라이선스

외부 게임 에셋은 CC0-1.0이 확인된 파일만 쓴다(명세서 §9). 게임에 넣은 파일은 「게임에 넣은 외부 에셋」 표에 배포 경로와 함께 적는다.

| 에셋 | 제작자 | URL | 라이선스 | 취득일 | 원본 파일 | 배포 경로 | 수정 내역 |
|---|---|---|---|---|---|---|---|
| 한글 글꼴 갈무리11(보통·굵게) | Lee Minseo(quiple) | https://galmuri.quiple.dev · npm `galmuri` 2.40.3 | SIL OFL 1.1 | 2026-12-14 | `Galmuri11.ttf`·`Galmuri11-Bold.ttf` | `godot/assets/fonts/galmuri/`(라이선스 `ofl.md`·`ofl-ko.md` 함께) | 수정 없음. Godot 웹판에서만 쓴다(브라우저는 기기 글꼴을 빌릴 수 없다, `godot/scripts/view/fonts.gd`). 글꼴 파일 단독 판매 금지 |
| 효과음 18종(집기·놓기·맞음·틀림·손 신호·던지기·받기·스위치·발전기·콩이·완료·시간 초과·카운트다운·참가·찰칵 등) | 직접 제작(코드, Web Audio 합성. 소리 파일 없음) | - | 프로젝트 소유 | 2026-11-27 | - | `src/audio/sfx.ts` | 명세서 후보였던 Kenney Interface Sounds(CC0)는 내려받기가 막혀 쓰지 않았다 |
| 배경음악 8곡(시작 화면·0~6장, 각 약 48초 되풀이)·효과음 6개(반짝·휙·톡·부드러운 종·단추·시작) | Codex(OpenAI)로 만든 합성 스크립트로 생성(파이썬 표준 라이브러리로 파형을 직접 합성, 외부 소리·샘플 없음) | - | 프로젝트 소유 | 2026-12-14 | - | 스크립트 `tools/audio/make_sounds.py` → Godot판 `godot/assets/sounds/codex/*.wav`(설명 `README.md`) | 사용자 허락(2026-12-14, ChatGPT 요금제의 Codex CLI). 다시 만들기: `python tools/audio/make_sounds.py`(고정 시드라 같은 파일). 재생 `godot/scripts/autoload/music.gd`·`godot/scripts/audio/sfx.gd` |
| 인트로(0장 시작 연출) 음악 2곡(18.9초·11.5초)·효과음 15개(방울·눈보라·나사·덜컹·추락 바람·별똥별·지나가는 썰매·쿵·빛줄기 끊김·달아나는 발굽·먹먹함·구르기·손 짚기·일어서기·눈 털기) | Codex(OpenAI)로 만든 합성 스크립트로 생성(파이썬 표준 라이브러리로 파형을 직접 합성, 외부 소리·샘플 없음) | - | 프로젝트 소유 | 2026-12-17 | - | 스크립트 `tools/audio/make_intro.py` → `godot/assets/sounds/codex/bgm_intro1·2.wav`, `sfx_in_*.wav`(설명 `README_intro.md`) | 사용자 요청(2026-12-17, ChatGPT 요금제의 Codex CLI). 다시 만들기: 만들어진 파일을 지운 뒤 `python tools/audio/make_intro.py`(고정 시드). 장면 박자는 `godot/scenes/prologue0.gd`의 `MUSIC_CUES`·`SOUND_CUES` |
| 요정 모델·모자 무늬 4종 | 직접 제작(코드) | - | 프로젝트 소유 | 2026-11-25 | - | `src/scene/elf.ts` | - |
| 사람 임시 모형(민재·엄마·아빠·할머니·아이 셋), 민재네 집 전체(2026-12-03 코드로 새로 지음: 판자벽·지붕·지붕창·굴뚝·베란다·창 그림·복도의 강아지 그림)·담요·물그릇, 3장 쪽문·장작·종이 상자·썰매·골대, 4장 트리·전구·단자·손발전기·연결판·스위치·장식·삼각대 사진기, 봉투·우표·집 도장 그림 | 직접 제작(코드) | - | 프로젝트 소유 | 2026-11-26 | - | `src/scene/people.ts`, `src/scene/chapter3.ts`, `src/scene/minjaeHouse.ts`, `src/game/chapter3.ts` | 인물 에셋(glb)을 받으면 사람 모형은 교체 |
| 광장 소품(썰매, 눈더미, 산타, 트리, 집, 벤치, 가로등) | 직접 제작(코드) | - | 프로젝트 소유 | 2026-11-25 | - | `src/scene/plaza.ts` | - |
| 프롤로그 장치(밤하늘 지붕·별·별빛 꼬리·눈 튀김·뷰파인더·사진 카드·손글씨 한 줄) | 직접 제작(코드·CSS) | - | 프로젝트 소유 | 2026-11-26 | - | `src/game/prologue.ts`, `src/ui/prologueUi.ts` | 글꼴은 번들하지 않음(기기 글꼴) |
| 선물 5종(스케치북, 색연필 통, 재봉틀 상자, 리본 축구공, 트리 수리 상자)·대상 고리 | 직접 제작(코드) | - | 프로젝트 소유 | 2026-11-25 | - | `src/scene/gifts.ts` | - |
| 2장 수선집(뒤뜰·덧문·걸쇠·받침대·통로·작업실·작업대·빨간 코트·체력 막대·교대 표시) | 직접 제작(코드) | - | 프로젝트 소유 | 2026-11-25 | - | `src/scene/chapter2.ts` | - |
| 행동 그림 8종(들기, 놓기, 함께 들기, 놓을 수 없음, 교대, 걸쇠, 문 밀기, 빈 손) | 직접 제작(SVG) | - | 프로젝트 소유 | 2026-11-25 | - | `src/ui/actionIcons.ts` | - |

글꼴은 번들하지 않고 기기 기본 글꼴을 쓴다.

## 게임에 넣은 외부 에셋(배포됨)

| 에셋 | 제작자 | 라이선스·증빙 | 원본 | 배포 경로 | 수정 내역 | 넣은 날 |
|---|---|---|---|---|---|---|
| Holiday Kit 2.0 조각 25개: cabin-wall, cabin-corner, cabin-doorway, cabin-window-a, cabin-wall-wreath, cabin-wall-roof, cabin-roof-snow, tree-snow-a, tree-snow-b, tree-decorated-snow, lantern, bench, snow-pile, rocks-medium, lights-colored, present-a-cube, present-b-cube, present-a-round, present-b-rectangle, snowman-hat, candy-cane-red(뒤 6개는 게임에 쓰이고 있었으나 이 표에 빠져 있어 2026-12-09 보탬), cabin-window-b, cabin-window-c, cabin-roof-snow-chimney, lantern-hanging(2026-12-10 마을 꾸밈으로 보탬. 웹판·Godot판 같은 파일) + `Textures/colormap.png` | Kenney | CC0 · `docs/asset-evidence/kenney/holiday-kit_2.0_License.txt` | `assets-src/kenney/kenney_holiday-kit_2.0.zip` → `Models/GLB format/` | `public/models/kenney-holiday/`, Godot판 `godot/assets/models/kenney-holiday/`(같은 파일) | 파일 수정 없음. 게임에서 ×2(집·트리), 벤치 ×1.25, 랜턴 ×1.5로 키우고 통나무집은 조각을 조립(`src/scene/kenney.ts`) | 2026-11-25 (STEP 04-1) |
| Homely House 1.0 중 4개: `house`, `fence_straight_long`, `fence_post`, `mailbox`(.gltf + .bin) + 공용 텍스처 `tiny_treats_texture_1.png` | Tiny Treats (Isa Lousberg) | CC0 · 동봉 `LICENSE.txt` "License: (Creative Commons Zero, CC0)" + 제작자 저장소 README "Licensed under CC0 1.0 Universal" → `docs/asset-evidence/tinytreats/homely-house_1.0_LICENSE.txt`. 제작자 배포 페이지 https://tinytreats.itch.io/homely-house (2026-11-26 확인): 정보 칸 "Asset license: Creative Commons Zero v1.0 Universal", 본문 "Free for personal and commercial use, no attribution required. (CC0 Licensed)" → 동봉 파일과 **일치**. 무료(Free 3.1 MB)·유료($3.95, .blend 원본) 중 무료 파일만 사용 · `docs/asset-evidence/tinytreats/itch-page-2026-11-26.txt` | 제작자 저장소 https://github.com/TinyTreats-Game-Assets/Tiny-Treats-Homely-House-1.0 (커밋 `75ad29a1`), 무료 게임용 파일(gltf)만 → `assets-src/tinytreats/`(SHA256SUMS.txt) | `public/models/tinytreats/`, Godot판 `godot/assets/models/tinytreats/`(같은 파일) | 파일 수정 없음. 게임에서 집 ×0.64·×0.76(문 높이를 Kenney 문 1.6 m에 맞춤), 울타리 ×0.6(높이 0.77 m), 우편함 ×0.75. 집 지붕 두 면에 둥근 눈, 우편함에 물고기 깃발을 코드로 덧붙임(`src/scene/plazaDressing.ts`) | 2026-11-26 (STEP 04-2 광장) |
| Snow 02 (1K 색 지도) | Poly Haven · Rob Tuytel | CC0(Poly Haven 전체 정책) · API 정보 `docs/asset-evidence/polyhaven/snow_02_api_info.json`(이름·제작자·files_hash). 라이선스 페이지 https://polyhaven.com/license (사용자 캡처 2026-11-26 `docs/asset-evidence/polyhaven/polyhaven-license-page_user-capture_2026-11-26.png`): "Our assets are all licensed as CC0", "You can use our assets for any purpose, including commercial work", "You do not need to give credit", "You can redistribute them" → **CC0 확인** | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/snow_02/` → `assets-src/polyhaven/`(색·노멀 1K, SHA256SUMS.txt) | `public/textures/polyhaven/snow_02_diff_512.jpg`, Godot판 `godot/assets/textures/polyhaven/snow_02_diff_512.jpg`(같은 파일) | 512 px로 줄이고 밝기를 흰색 가까이(평균 250), 대비 30%로 낮춤. 노멀맵은 플레이 거리에서 거의 안 보여 쓰지 않음 | 2026-11-26 (STEP 04-2 광장) |
| Cobblestone Floor 001 (1K 색 지도) | Poly Haven · Rob Tuytel | CC0 · API 정보 `docs/asset-evidence/polyhaven/cobblestone_floor_001_api_info.json`. 라이선스 페이지 CC0 확인(위 캡처, 사이트 전체 정책) | 같은 경로 `.../1k/cobblestone_floor_001/` → `assets-src/polyhaven/` | `public/textures/polyhaven/cobblestone_floor_001_diff_512.jpg`, Godot판 `godot/assets/textures/polyhaven/cobblestone_floor_001_diff_512.jpg`(같은 파일) | 512 px. 다진 눈길 가운데 둥근 돌 윗면 16개 자리에만 마스크로 드러내고 푸르고 밝게 덧칠(`packedPathTexture`) | 2026-11-26 (STEP 04-2 광장) |
| Hooded Adventurer | Quaternius | CC0 · 아래 확인 기록 | `assets-src/quaternius/Hooded_Adventurer_by_Quaternius_-_y9KWOVG21R.glb` | `public/models/quaternius/hooded-adventurer.glb`, Godot판 `godot/assets/models/quaternius/hooded-adventurer.glb`(같은 파일) | 파일 수정 없음. 게임에서 미니 요정으로 꾸밈(머리 1.75배·다리 짧게·다시 칠하기·후드·칼 숨김·요정 모자·귀, `src/scene/miniElf.ts`). STEP 04-3부터 같은 파일로 **도토**(나이 든 정비공 요정: 주황 작업복·가죽 비행 모자·고글·회색 콧수염·렌치)도 만든다(`src/scene/characters.ts`, 수염·모자·렌치는 코드로 만든 도형). 이 파일로 만든 산타는 이제 아래 사용자 산타 에셋을 못 불러올 때만 대신 쓴다 | 2026-11-25 (STEP 04-1) |
| 산타(Santa.glb) | 사용자 제공(프로젝트 소유자가 전달) | 사용자가 직접 준 프로젝트용 에셋 · Blender glTF I/O 4.3 출력, 외부 출처 표기 없음 | `assets-src/custom/Santa.glb`(SHA256 `f615900d…5d811a93`, SHA256SUMS.txt) | `public/models/custom/santa.glb`, Godot판 `godot/assets/models/custom/santa.glb`(같은 파일) | 파일 수정 없음. 게임에서 머리 꼭대기(모자 제외)를 4.3에 맞춰 키움(×2.59). 동작은 Idle을 쓰고, 걷기·손 흔들기·썰매 받치기·고개 숙이기는 뼈를 코드로 돌려 얹음(`src/scene/santa.ts`). ReceiveGift(무릎 꿇고 두 손으로 받기)는 아직 안 씀 | 2026-11-26 |
| 꼬마 요정(LittleElf.glb) | 사용자 제공(프로젝트 소유자가 전달) | 사용자가 직접 준 프로젝트용 에셋, 외부 출처 표기 없음 | `assets-src/custom/LittleElf.glb`(SHA256 `bf6a79a1…b015daf8`, SHA256SUMS.txt) | `public/models/custom/little-elf.glb`, Godot판 `godot/assets/models/custom/little-elf.glb`(같은 파일) | 파일 수정 없음. 키 1.42 m, 팀 색 옷·모자 무늬(원통 UV)를 코드로 입힘. 걷기·들고 걷기는 속도에 맞춰 보폭을 키우고, 손 흔들기·행동·맞음·쓰러짐은 뼈를 코드로 돌림(`src/scene/littleElf.ts`). 플레이어 요정 넷에 쓴다(도토는 예전 Hooded Adventurer 그대로) | 2026-11-27 |
| 유나(Yuna.glb, v6) | 사용자 제공(프로젝트 소유자가 Blender로 직접 제작, 2026-12-03) | 사용자가 직접 만든 프로젝트용 에셋 · 외부 캐릭터·의상 모델 없음. 표면은 사용자의 설정화와 이 프로젝트의 고래 그림. 제작 도구 Blender(GPL, 결과물에는 적용되지 않음) | `assets-src/custom/Yuna.glb`(SHA256 `59eaf13f…90252c90`, SHA256SUMS.txt) · 편집 원본 `assets-src/custom/Yuna.blend`(v5 것, v6 원본은 받지 않음) | `public/models/custom/yuna.glb`(같은 파일), Godot판 `godot/assets/models/custom/yuna.glb`(같은 파일) | 파일 수정 없음. 키 3.20. 래글런 소매·어깨·팔꿈치·손가락 뼈 추가(v6). 동작 Idle·Walk·Wave·WindowLook·DrawSeated(의자·연필·책)·ShowSketch. 1장 창가·현관·끝 장면에 쓴다(`src/scene/yuna.ts`). v3 때 코드로 하던 아이 체형 고치기는 에셋에 들어가 있어 뺐다. 스케치북 펼친 면만 `yuna-sketchbook.jpg`로 바꿔 끼운다 | 2026-12-03 |
| 민재(Minjae.glb, v2) | 사용자 제공(프로젝트 소유자 전달, 2026-12-03) | 사용자가 준 프로젝트용 에셋, 외부 출처 표기 없음 | `assets-src/custom/Minjae.glb`(SHA256 `f73e0268…531b7de0`, SHA256SUMS.txt) | `public/models/custom/minjae.glb`(같은 파일), Godot판 `godot/assets/models/custom/minjae.glb`(같은 파일) | 파일 수정 없음. 키 3.30. 동작 Idle·Walk·Wave·LookDown·CrouchBall·RollBall·Beckon·Reach·Hug. 3장 끝 장면(`src/scene/people.ts`가 자세를 동작으로 바꾼다). 못 불러오면 기본 도형 | 2026-12-03 |
| 민재 아빠(MinjaeFather.glb) | 사용자 제공(프로젝트 소유자 전달, 2026-12-03) | 사용자가 준 프로젝트용 에셋, 외부 출처 표기 없음 | `assets-src/custom/MinjaeFather.glb`(SHA256 `44ea4189…7e01ea8f`, SHA256SUMS.txt) | `public/models/custom/minjae-father.glb`(같은 파일), Godot판 `godot/assets/models/custom/minjae-father.glb`(같은 파일) | 파일 수정 없음. 키 4.27. 동작 Idle·Walk·Crouch·KneelPet. 3장 끝 장면(아빠, `src/scene/people.ts`가 자세를 동작으로 바꾼다). 못 불러오면 기본 도형 | 2026-12-03 |
| 민재 엄마(MinjaeMother.glb) | 사용자 제공(프로젝트 소유자 전달, 2026-12-03) | 사용자가 준 프로젝트용 에셋, 외부 출처 표기 없음 | `assets-src/custom/MinjaeMother.glb`(SHA256 `ea3bdb73…9e4b2643`, SHA256SUMS.txt) | `public/models/custom/minjae-mother.glb`(같은 파일), Godot판 `godot/assets/models/custom/minjae-mother.glb`(같은 파일) | 파일 수정 없음. 키 3.95. 동작 Idle·Walk·Crouch·CarryBowl·OfferBowl·LayBlanket·Wave. 3장 끝 장면(엄마, `src/scene/people.ts`가 자세를 동작으로 바꾼다). 못 불러오면 기본 도형 | 2026-12-03 |
| 유나의 고래 그림(크레파스) | 사용자 제공(프로젝트 소유자가 전달, 2026-12-02) | 사용자가 준 프로젝트용 그림, 외부 출처 표기 없음 | `assets-src/custom/yuna-whale.png`(SHA256 `d12f75fa…`, SHA256SUMS.txt) | `public/textures/custom/yuna-whale-cut.webp`(종이 바탕을 투명하게 뺀 1024 px), `public/textures/custom/yuna-sketchbook.jpg`(펼친 두 쪽 스케치북 텍스처, Godot판 `godot/assets/textures/custom/yuna-sketchbook.jpg` 같은 파일) | 1장 유나 스케치북(에셋 안 텍스처 교체)·방 벽 그림·그림책·기억 1 회상 등 고래 그림 전부(`drawWhale`) | 2026-12-02 |
| 지우(Jiwoo.glb, v2) | 사용자 제공(프로젝트 소유자가 Blender로 직접 제작, 2026-12-02) | 사용자가 직접 만든 프로젝트용 에셋 · 얼굴·단발 텍스처는 프로젝트의 지우 참조 이미지에서 제작해 내장. 제작 도구 Blender(GPL, 결과물에는 적용되지 않음) | `assets-src/custom/Jiwoo.glb`(SHA256 `5ec5b20a…`, SHA256SUMS.txt) | `public/models/custom/jiwoo.glb`(같은 파일), Godot판 `godot/assets/models/custom/jiwoo.glb`(같은 파일) | 파일 수정 없음. 키 3.34. 게임에서는 불러오지 않고 1장 인트로 영상 촬영(`?cinema=intro1`, src/cinema/)에만 쓴다. 앉기·책상 자세는 뼈를 코드로 돌림 | 2026-12-02 |
| 할머니(Grandma.glb) | 사용자 제공(프로젝트 소유자가 직접 제작, 2026-12-04) | 사용자가 직접 만든 프로젝트용 에셋 | `assets-src/custom/Grandma.glb`(SHA256 `deb11cc5…`, SHA256SUMS.txt) | `public/models/custom/grandma.glb`(같은 파일), Godot판 `godot/assets/models/custom/grandma.glb`(같은 파일) | 파일 수정 없음. 키 3.7. 동작 Idle·Walk·PressButton·VSign·PhotoPose 중 Idle·Walk·PressButton만 쓴다(끝 사진은 브이 없이). 4장에 들어갈 때만 불러온다(이야기 모드는 3장에서 미리 받음) | 2026-12-04 |
| 코트 소녀(lastgift-coat-girl.glb) | 사용자 제공(프로젝트 소유자 전달) | 사용자가 준 프로젝트용 에셋 · Blender glTF I/O 4.3.47 출력, 파일 안 외부 출처 표기 없음 | `assets-src/incoming/lastgift-coat-girl.glb`(SHA256 `a37552e6…991e6699`) | Godot판 `godot/assets/models/custom/coat-girl.glb`(같은 파일, 웹판에는 아직 없음) | 파일 수정 없음. 키 2.99, 빨간 더플코트. 동작 Idle·Walk·BeforeRepair·ReceiveCoat·ShowHands. 2장 수선집: 놀이 중 작업실에 서 있고, 끝 장면(소매를 고친 빨간 코트)을 이 캐릭터로 3D로도 만든다(2026-12-09 사용자 결정 (다)). 놀이 중에는 소매가 긴 상태(BeforeRepair)로 서 있고, 작업실 옷걸이의 코드 빨간 코트는 뺀다(같은 날 결정). 장면 배치는 Godot 장면 단계에서 | 2026-12-09 |
| 재봉사(lastgift-seamstress.glb) | 사용자 제공(프로젝트 소유자 전달) | 사용자가 준 프로젝트용 에셋 · Blender glTF I/O 4.3.47 출력, 파일 안 외부 출처 표기 없음 | `assets-src/incoming/lastgift-seamstress.glb`(SHA256 `30c140d8…03e643d8`) | Godot판 `godot/assets/models/custom/seamstress.glb`(같은 파일, 웹판에는 아직 없음) | 파일 수정 없음. 키 3.89, 앞치마·돋보기·재단 가위(가위 뼈 있음). 동작 Idle·Walk·SewSleeve·SnipThread·OfferCoat(박기·실 끊기는 앉은 자세라 의자가 필요). 2장 수선집 작업실과 끝 장면(위 코트 소녀와 같은 결정). 수선집 주인은 이 아주머니로 맞춘다(2장 영상 속 인물과 같은 모습, 2026-12-09 결정) | 2026-12-09 |
| 1장 인트로 영상(intro1.mp4·webm·jpg, v9) | 사용자 제공(프로젝트 소유자가 직접 만든 영상, 2026-12-03) | 사용자가 직접 만든 프로젝트용 영상 | 받은 파일 `lastgift-chapter1-intro-v9.mp4`(1280×720 24fps, 42초, 배경 음악 포함) | `public/video/intro1.mp4`(받은 파일 그대로) · `intro1.webm`(같은 영상을 VP9·Opus로 다시 인코딩) · `intro1.jpg`(1초 장면) · Godot판 `godot/assets/video/intro1.ogv`(같은 영상을 Ogg Theora·Vorbis로 다시 인코딩, 2026-12-11) | 대사·자막 없음. 게임 소리가 켜져 있으면 음악과 함께 재생. 이전 렌더 영상(`src/cinema/intro1.ts`)은 촬영 틀로만 남긴다 | 2026-12-03 |
| 2장 시작 영상(intro2.mp4·webm·jpg) | 사용자 제공(프로젝트 소유자가 직접 만든 그림 애니메이션, 2026-12-04) | 사용자가 직접 만든 프로젝트용 영상 | 받은 파일 `lastgift-chapter2-intro-illustrated.mp4`(1280×720 24fps, 24초, 소리 포함, SHA256 `812a5d58…`) | `public/video/intro2.mp4`(받은 파일을 다시 인코딩 없이 faststart로만 다시 담음) · `intro2.webm`(VP9·Opus) · `intro2.jpg`(1초 장면) · Godot판 `godot/assets/video/intro2.ogv`(같은 영상을 Ogg Theora·Vorbis로 다시 인코딩, 2026-12-11) | 대사·자막 없음. 2장 시작에 한 번(이야기 모드는 시도마다 한 번), 건너뛰기 가능 | 2026-12-04 |
| 3장 시작 영상(intro3.mp4·webm·jpg) | 사용자 제공(프로젝트 소유자가 직접 만든 그림 애니메이션, 2026-12-04) | 사용자가 직접 만든 프로젝트용 영상 | 받은 파일 `lastgift-chapter3-intro.mp4`(1280×720 24fps, 11.25초, 소리 포함, SHA256 `7f61209f…`) | `public/video/intro3.mp4`(받은 파일을 다시 인코딩 없이 faststart로만 다시 담음) · `intro3.webm`(VP9·Opus) · `intro3.jpg`(1초 장면) · Godot판 `godot/assets/video/intro3.ogv`(같은 영상을 Ogg Theora·Vorbis로 다시 인코딩, 2026-12-11) | 대사·자막 없음. 3장 시작에 한 번(이야기 모드는 시도마다 한 번), 건너뛰기 가능 | 2026-12-04 |
| 1장 끝 영상(ch1-ending.mp4·webm·jpg) | 사용자 제공(프로젝트 소유자가 직접 만든 그림 애니메이션, 2026-12-04) | 사용자가 직접 만든 프로젝트용 영상 | 받은 파일 `lastgift-chapter1-ending-yuna-sketchbook.mp4`(1280×720 24fps, 13.5초, 소리 포함, SHA256 `7e8e2972…`) | mp4(받은 파일을 다시 인코딩 없이 faststart로만 다시 담음) · webm(VP9·Opus) · jpg(1초 장면) · Godot판 `godot/assets/video/ch1-ending.ogv`(같은 영상을 Ogg Theora·Vorbis로 다시 인코딩, 2026-12-11) | 대사·자막 없음. 1장 끝(사진기가 유나네 현관에 닿을 때), 건너뛰기 가능 | 2026-12-04 |
| 2장 끝 영상(ch2-red-coat.mp4·webm·jpg) | 사용자 제공(프로젝트 소유자가 직접 만든 그림 애니메이션, 2026-12-04) | 사용자가 직접 만든 프로젝트용 영상 | 받은 파일 `lastgift-chapter2-ending-grip.mp4`(1280×720 24fps, 14초, 소리 포함, SHA256 `2bd33dee…`) | mp4(받은 파일을 다시 인코딩 없이 faststart로만 다시 담음) · webm(VP9·Opus) · jpg(1초 장면) · Godot판 `godot/assets/video/ch2-red-coat.ogv`(같은 영상을 Ogg Theora·Vorbis로 다시 인코딩, 2026-12-11) | 대사·자막 없음. 2장 끝(재봉틀을 내려놓은 뒤), 건너뛰기 가능 | 2026-12-04 |
| Shiba Inu(콩이) | Quaternius | CC0 · 아래 「2026-11-25 시바견(콩이) 파일 검수」·공식 팩 페이지·동봉 `License.txt` | `assets-src/quaternius/Shiba_Inu_by_Quaternius_-_y4wdQpg767.glb`(SHA256 `9cbd4f1e…3fff54a`) | `public/models/quaternius/shiba-inu.glb`(같은 파일, SHA256 같음), Godot판 `godot/assets/models/quaternius/shiba-inu.glb`(같은 파일) | 파일 수정 없음. 게임에서 ×0.37(머리 꼭대기 약 1.15, 0장 요정 1.32보다 조금 작게), 주황 털 `#d9822b`·크림 `#f6ead8`·금속감 0으로 다시 칠함, 꼬리 뼈 3개를 코드로 흔든다(`src/scene/characters.ts`). 프롤로그 단체사진에서 꼬리만 지나간다 | 2026-11-26 (STEP 04-3) |
| Stag(순록 = 루돌프 두 마리) | Quaternius(Ultimate Animated Animal Pack) | CC0 · https://quaternius.com/packs/ultimateanimatedanimals.html · 프로젝트 소유자가 같은 팩에서 받아 CC0임을 확인해 전달(2026-12-04) | `assets-src/quaternius/Stag.blend`(Blender 2.79, SHA256 `09cc635a…12c50c3c`, SHA256SUMS.txt) | `public/models/quaternius/stag.glb`(SHA256 `f1c33d54…b6c960558d`), Godot판 `godot/assets/models/quaternius/stag.glb`(같은 파일) | 형식만 바꿈(`assets-src/quaternius/stag-convert.py`, Blender 5.x bpy): 2.79 재질을 원래 색 그대로 Principled로 다시 만들어 glTF로 내보냄. 메시·뼈·동작 13종(Idle·Idle_2·Eating·Walk·Gallop 등)·뿔(머리 뼈에 붙음)은 그대로. 게임에서 ×0.5, 금속감 0, 고삐를 매면 코드로 빨간 목 띠·금방울·고삐 두 줄, 빛나는 빨간 코를 더한다(`src/scene/reindeer.ts`). 인트로·0·5·6장 | 2026-12-04 |
| 효과음: Impact Sounds 1.0 중 18개(footstep_snow 5, impactSoft_medium·heavy 6, impactBell_heavy 1, impactPlank_medium 3, impactWood_light 3), Interface Sounds 1.0 중 12개(pluck_001·002, confirmation_001~003, error_006, maximize_003, minimize_002, select_005, back_003, glass_002, drop_002), Music Jingles 1.0 중 1개(jingles_PIZZI07) | Kenney | CC0 · 각 꾸러미 동봉 `License.txt` "License: (Creative Commons Zero, CC0)" → `docs/asset-evidence/kenney/{impact-sounds,interface-sounds,music-jingles}_1.0_License.txt`. 배포 페이지 https://kenney.nl/assets/impact-sounds · /interface-sounds · /music-jingles (2026-12-10 확인, "CC0 License") | `assets-src/kenney/kenney_impact-sounds.zip`, `kenney_interface-sounds.zip`, `kenney_music-jingles.zip`(SHA256SUMS.txt) | Godot판 `godot/assets/sounds/kenney/{impact,interface,jingles}/`(같은 .ogg, 꾸러미마다 `License.txt` 함께). 웹판은 여전히 Web Audio 합성 | 파일 수정 없음. 소리 크기·높낮이 흔들기만 코드에서(`godot/scripts/audio/sfx.gd`) | 2026-12-10 (사용자 허락) |

배포 확인: `npm run build` 뒤 `dist/models/`에 위 파일만 들어간다(Kenney 22개, Quaternius 3개, Tiny Treats 4개, 사용자 제공 1개).

## 받았지만 아직 게임에 넣지 않은 사용자 에셋(`assets-src/incoming/`)

받은 파일을 그대로 보관한다(수정 없음). 쓰임새·제작 방식은 아직 정해지지 않았으니, 게임에 넣을 때 위 표로 옮기며 채운다.

| 에셋 | 제작자 | 원본(SHA256) | 상태 | 받은 날 |
|---|---|---|---|---|
| 그림 7장(`ChatGPT 이미지 2026년 11월 27일 오후 12_47_15.png` 외 6장, 각 2~3 MB) | 사용자 제공(프로젝트 소유자가 ChatGPT 이미지 생성으로 직접 만듦, 2026-12-09 확인) | `assets-src/incoming/ChatGPT 이미지 *.png`(12_47_15 `025eca4d…c38890b8`, 12_47_38 `25748c82…a42283b3`, 12_47_56 `bc009c89…2d625ea5`, 12_48_00 `e274ec23…12b81f87`, 12_48_04 `980d707a…86d289e6`, 12_48_07 `38808bd7…cf9e1956`, 12월 2일 12_53_51 `3e6e4134…08c3538d`) | 게임에 넣지 않고 참고 자료로 보관(2026-12-09 사용자 결정). 복사본 `docs/references/character-sheets/`: 썰매·산타·요정(12_47_15), 할머니(12_47_38), 민재 아빠(12_47_56), 민재 엄마(12_48_00), 민재(12_48_04), 유나(12_48_07)는 이미 게임에 든 캐릭터·썰매의 설정화, 고래(12월 2일)는 게임의 `yuna-whale.png`와 같은 그림(다른 파일). 썰매 다시 만들기·고래 그림 교체는 하지 않는다 | 2026-12-09 |

## 확보한 외부 에셋 팩(원본 보관, 아직 게임에 넣지 않음)

| 확인일 | 팩 | 제작자 | 공식 URL | 동봉 라이선스 원문 | 원본 보관 | 증빙 | 채택 상태 |
|---|---|---|---|---|---|---|---|
| 2026-11-25 | Holiday Kit 2.0 (GLB·FBX·OBJ 각 99개, 텍스처 `colormap.png` 공용) | Kenney | https://kenney.nl/assets/holiday-kit | "License: (Creative Commons Zero, CC0) http://creativecommons.org/publicdomain/zero/1.0/" · "Creation date: 11-12-2024" | `assets-src/kenney/kenney_holiday-kit_2.0.zip` (SHA256 `fde4d514…8dd769`) | `docs/asset-evidence/kenney/holiday-kit_2.0_License.txt` | 확보(CC0 확인). STEP 04에서 쓸 파일만 복사 예정 |
| 2026-11-25 | Mini Characters 2.0 (GLB·FBX·OBJ 각 43개, 사람 20종·보조기구·소품) | Kenney | https://kenney.nl/assets/mini-characters | 같은 문구 · "Creation date: 07-11-2026" | `assets-src/kenney/kenney_mini-characters_2.0.zip` (SHA256 `add348e9…d1bb7`) | `docs/asset-evidence/kenney/mini-characters_2.0_License.txt` | 확보(CC0 확인). STEP 04에서 쓸 파일만 복사 예정 |

두 팩 모두 Kenney가 만든 파일만 들어 있다(제3자 파일 없음). 사용자가 kenney.nl에서 내려받아 올린 zip이다.

### 2026-11-25 첫 검수(명세서 §9)

비교 화면: `docs/asset-evidence/kenney/2026-11-25_scale-check.png` (지금 게임의 요정 키 약 1.36 m, 재봉틀 상자 1.4 × 0.6 m와 나란히)

| 확인 항목 | 결과 |
|---|---|
| 단위·기준점 | 1단위 = 1 m로 보면 문틀 `cabin-doorway` 높이 1.0, 벽 한 칸 1.0 × 1.0. 모든 모델의 원점이 바닥(최저 y ≈ 0)이라 그대로 세울 수 있다 |
| 사람 키 | `character-female-a` 약 0.81, `character-male-b` 약 0.67(같은 팩 문 높이 1.0과 맞는 비율) |
| 트리 | `tree-decorated-snow` 높이 2.29, 꼭대기 별 있음(4장 트리 후보) |
| 문 | `cabin-door-rotate`에 `open`, `close`, `open-and-close` 애니메이션 있음(2장 덧문 후보) |
| 사람 애니메이션 | 모든 캐릭터 공통 32개: `idle`, `walk`, `sprint`, `pick-up`, `holding-both`(상자 들기), `interact-right/left`(스위치·문), `emote-yes/no`, `sit`, `crouch` 등. 손 흔들기·브이·볼 비비기는 없음 |
| 지금 게임과의 크기 차이 | Kenney 사람·문은 지금 요정(1.36 m)·덧문(2.1 m)보다 작다. 그대로 쓰면 맞지 않으므로 STEP 04에서 Kenney 모델 전체에 같은 배율(약 ×2: 문 2.0 m, 어른 약 1.6 m)을 주고, 요정은 사람보다 작게(약 ×1.4) 맞추는 안을 검토 |
| 참고 | `character-female-a`는 목발을 짚은 모습(접근성 다양성 캐릭터). 팩에 휠체어·흰 지팡이·보청기 소품도 있다 |
| 양말 | `sock-red`(높이 0.62)는 있지만 산타 얼굴 자수는 없음 → 5장 빈 양말은 직접 덧그림 필요 |

## 외부 에셋 후보(아직 게임에 넣지 않음)

후보는 배포 목록에 넣지 않는다. 게임에 넣을 때 실제 모델 파일을 저장소에 복사하고 위 표로 옮긴다.
증빙 보관 경로: `docs/asset-evidence/quaternius-animated-animals/`, `docs/asset-evidence/quaternius-modular-women/`

| 확인일 | 모델명 | 제작자 | 공식 팩 URL | 개별 모델 URL | 실제 라이선스 표기 | 동봉 파일 확인 | 채택 상태 |
|---|---|---|---|---|---|---|---|
| 2026-11-25 | Shiba Inu (시바견, 콩이 후보) | Quaternius | https://quaternius.com/packs/ultimateanimatedanimals.html | https://poly.pizza/m/y4wdQpg767 | 팩 페이지 `License` → `CC0`(creativecommons.org/publicdomain/zero/1.0/) · 개별 페이지 "퍼블릭 도메인(CC0)", 포함 항목 "애니메이션 동물 팩 12개 모델" | 동봉 `License.txt` CC0(사용자 캡처). 받은 GLB 직접 확인: 파일 안 라이선스 표기 없음(generator "FBX2glTF v0.9.7"), 뼈 46개(꼬리 3·목 3·귀 4×2), 동작 12종(같은 동작이 이름만 달리 두 벌). 원본 `assets-src/quaternius/Shiba_Inu_by_Quaternius_-_y4wdQpg767.glb`(SHA256 `9cbd4f1e…3fff54a`) | **채택**(2026-11-26 STEP 04-3, 위 「게임에 넣은 외부 에셋」 표) |
| 2026-11-25 | Hooded Adventurer (요정 몸, **게임에 넣음**) | Quaternius | https://quaternius.com/packs/ultimatemodularwomen.html | Poly Pizza ID `y9KWOVG21R`(받은 파일 이름 기준) | 팩 페이지 `License` → `CC0`(creativecommons.org/publicdomain/zero/1.0/), "10 Different characters with 24 animations… free to use in personal and commercial projects" · Poly Pizza "2022년 4월 10일 • FBX/GLTF 형식 • 퍼블릭 도메인(CC0)", 제작자 쿼터니우스, 포함 항목 "궁극의 모듈형 여성용 팩 10개 모델" | 받은 GLB 직접 확인: 파일 안 라이선스 표기 없음(generator "FBX2glTF v0.9.7"), 동작 24개·4부분 구조가 팩 설명과 일치. 원본 `assets-src/quaternius/Hooded_Adventurer_by_Quaternius_-_y9KWOVG21R.glb`(SHA256 `703d20f5…3608b`). 팩 zip의 `License.txt`는 미확인 | 후보(CC0 확인 완료) |
| 2026-11-25 | Husky (허스키, 콩이 후보) | Quaternius | https://quaternius.com/packs/ultimateanimatedanimals.html | https://poly.pizza/m/wcWiuEqwzq | 팩 페이지 `License` → `CC0` · 개별 페이지 "퍼블릭 도메인(CC0)", 포함 항목 "애니메이션 동물 팩 12개 모델" | 위와 같은 동봉 `License.txt` 확인. 모델 파일은 아직 저장소에 없음 | 후보(CC0 확인 완료) |

### 2026-11-25 확인 기록(Shiba Inu·Husky)

| 확인 대상 | 결과(원문) | 확인 방법 · 증빙 |
|---|---|---|
| 팩 페이지 라이선스 | 팩 정보 칸 `License` → `<a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>`, "free to use in personal and commercial projects" | 직접 받아 HTML 확인 |
| 팩 페이지 위쪽 「License」 버튼 | `/license.html`(QAL)로 가는 사이트 공통 메뉴. 팩 전용 표기 아님 | HTML 확인 |
| 제작자 FAQ | "Each kit's license is listed in the details panel on the right of its page, and it's also included as a .txt file in the download." / "each kit uses either CC0 or the QAL License" | 웹 읽기 |
| Poly Pizza 시바견 | 제목 "시바견 - Quaternius 제작", 제작자 쿼터니우스, "2021년 9월 7일 • FBX/GLTF 형식 • 퍼블릭 도메인(CC0)", 포함 항목 "애니메이션 동물 팩 12개 모델" | 사용자 화면 캡처(브라우저 번역 화면) `2026-11-25_polypizza_shiba-inu.jpg` |
| Poly Pizza 허스키 | 제목 "허스키 - Quaternius 제작", 제작자 쿼터니우스, "2021년 9월 7일 • FBX/GLTF 형식 • 퍼블릭 도메인(CC0)", 포함 항목 "애니메이션 동물 팩 12개 모델" | 사용자 화면 캡처 `2026-11-25_polypizza_husky.jpg` |
| Poly Pizza 번들 | 제작자 쿼터니우스, "12가지 종류의 동물…개인 및 상업 프로젝트에서 무료로 사용", "최종 업데이트: 2022년 7월 9일 • 라이선스: 퍼블릭 도메인(CC0)" | 사용자 화면 캡처 `2026-11-25_polypizza_bundle.jpg` |
| 내려받은 팩의 `License.txt` | "LowPoly Models by @Quaternius … License: CC0 1.0 Universal (CC0 1.0) Public Domain Dedication https://creativecommons.org/publicdomain/zero/1.0/" | 사용자 화면 캡처 `2026-11-25_License-txt.jpg` |
| 자동 접속 | poly.pizza는 Cloudflare 봇 차단으로 자동 확인 불가. 우회하지 않고 사용자 캡처로 대신함 | - |

판정: 공식 팩 페이지·두 개별 모델 페이지·번들 페이지·동봉 `License.txt`가 모두 **CC0**로 일치한다. 다른 조건은 발견되지 않았다.
남은 일(채택할 때): 실제 모델 파일(glTF)을 원본 zip과 함께 저장소에 넣고, 원본 파일명·배포 경로·수정 내역(축소·재색상·본 보완)을 위 표에 기록한다.
`License.txt` 캡처에는 팩 이름이 보이지 않으므로, 원본 zip을 넣을 때 그 안의 `License.txt`를 함께 보관해 다시 확인한다.

### 2026-11-25 시바견(콩이) 파일 검수

| 항목 | 결과 |
|---|---|
| 원본 크기 | 키 약 3.1, 몸길이 약 4.3(단위가 커서 그대로 쓰면 안 된다) |
| 게임 크기 안 | ×0.15 → 머리까지 약 0.46 m, 몸길이 약 0.64 m(미니 요정 0.95 m의 허리쯤) |
| 동작 12종 | Idle, Idle_2, Idle_2_HeadLow, Walk, Gallop, Gallop_Jump, Jump_ToIdle, Eating, Attack, Idle_HitReact_Left/Right, Death. 꼬리 흔들기·볼 비비기·공 밀기는 없음 → 꼬리·목·머리 뼈를 코드로 움직여 만든다 |
| 색 | 변환 과정에서 어둡고 금속 느낌(metalness 0.4)이라, 주황 털 `#d9822b`·크림 `#f6ead8`·금속감 0으로 다시 칠함 |
| 비교 화면 | `docs/asset-evidence/quaternius-animated-animals/2026-11-25_kongi-shiba-prototype_game.png`, 시제품 `tools/prototypes/kongi-shiba-and-elves.html` |

### 2026-11-25 Hooded Adventurer 확인 기록

| 확인 대상 | 결과(원문) | 확인 방법 · 증빙 |
|---|---|---|
| 공식 팩 페이지 | "Quaternius • Ultimate Modular Women Pack", 정보 칸 `License` → `CC0`, "February 2022 10 Different characters with 24 animations! Each character is divided into 4 models" | 직접 받아 HTML 확인 |
| Poly Pizza 개별 페이지 | 제작자 쿼터니우스, "2022년 4월 10일 • FBX /GLTF 형식 • 퍼블릭 도메인(CC0)", 포함 항목 "궁극의 모듈형 여성용 팩 10개 모델". 캡처 위쪽이 잘려 모델 이름은 화면에 없음 | 사용자 캡처(브라우저 번역) `2026-11-25_polypizza_hooded-adventurer.jpg` |
| 받은 파일 | 동작 24개(Idle, Walk, Run, Wave, Interact 등), 메시 4부분(Head·Body·Legs·Feet)+칼, 뼈 62개 → 팩 설명과 일치 | 직접 분석 |

미니 요정 꾸미기 시제품(머리 1.75배·다리 짧게·옷 다시 칠하기·후드 숨김·눈 검정·이마~눈썹 위까지 덮는 요정 모자·뾰족 귀):
`tools/prototypes/mini-elf-hooded.html`, 화면 `docs/asset-evidence/quaternius-modular-women/2026-11-25_mini-elf-prototype_*.png`. 게임에는 아직 넣지 않았다.

## 코드 의존성(소프트웨어 라이선스, 별도 관리)

| 패키지 | 버전 | 라이선스 |
|---|---|---|
| three | 0.187.0 | MIT |
