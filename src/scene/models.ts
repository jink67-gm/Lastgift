// glTF 모델 불러오기. 게임 시작 전에 필요한 모델을 한 번에 불러 두고, 장면에서는 복제해 쓴다.
// 불러오기에 실패해도 게임은 계속된다(기본 도형으로 대신 그린다). 판정은 모델과 무관하다.
import type * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

/** Kenney 모델은 1단위 = 문 높이라 실제 크기(문 2 m)에 맞게 키운다 */
export const KENNEY_SCALE = 2;

export const MODEL_FILES = {
  elf: 'quaternius/hooded-adventurer.glb',
  // 꼬마 요정: 사용자가 준 에셋(뼈대·동작 포함). 있으면 이것을 쓰고, 없으면 위 미니 요정·기본 도형
  littleElf: 'custom/little-elf.glb',
  // 콩이(유기견): Quaternius Shiba Inu(CC0). 다시 칠하고 줄여 쓴다
  dog: 'quaternius/shiba-inu.glb',
  // 순록(5·6장): Quaternius Stag(CC0). 사용자가 준 .blend를 glb로 바꿨다(재질은 원래 색 그대로)
  reindeer: 'quaternius/stag.glb',
  // 산타: 사용자가 준 에셋(Idle·ReceiveGift 동작 포함)
  santa: 'custom/santa.glb',
  // 유나: 사용자가 준 에셋(Idle·Walk·WindowLook·DrawSeated·ShowSketch, 스케치북·연필 포함)
  yuna: 'custom/yuna.glb',
  // 지우: 사용자가 준 에셋(Idle·Walk·Wave·Point·ShowCard, 카드 포함)
  jiwoo: 'custom/jiwoo.glb',
  // 민재(3장): 사용자가 준 에셋(Idle·Walk·Wave·LookDown·CrouchBall·RollBall·Beckon·Reach·Hug)
  minjae: 'custom/minjae.glb',
  // 민재 아빠·엄마(3장): 사용자가 준 에셋(아빠 Idle·Walk·Crouch·KneelPet, 엄마 Idle·Walk·Crouch·CarryBowl·OfferBowl·LayBlanket·Wave)
  minjaeDad: 'custom/minjae-father.glb',
  minjaeMom: 'custom/minjae-mother.glb',
  // 할머니(4장): 사용자가 준 에셋(Idle·Walk·PressButton·VSign·PhotoPose)
  grandma: 'custom/grandma.glb',
  cabinWall: 'kenney-holiday/cabin-wall.glb',
  cabinCorner: 'kenney-holiday/cabin-corner.glb',
  cabinDoorway: 'kenney-holiday/cabin-doorway.glb',
  cabinWindow: 'kenney-holiday/cabin-window-a.glb',
  cabinWreath: 'kenney-holiday/cabin-wall-wreath.glb',
  cabinGable: 'kenney-holiday/cabin-wall-roof.glb',
  cabinRoof: 'kenney-holiday/cabin-roof-snow.glb',
  // 마을 꾸밈(2026-12-10): 창문 두 종류, 굴뚝 지붕, 처마에 거는 등불
  cabinWindowB: 'kenney-holiday/cabin-window-b.glb',
  cabinWindowC: 'kenney-holiday/cabin-window-c.glb',
  cabinRoofChimney: 'kenney-holiday/cabin-roof-snow-chimney.glb',
  lanternHanging: 'kenney-holiday/lantern-hanging.glb',
  treeSnowA: 'kenney-holiday/tree-snow-a.glb',
  treeSnowB: 'kenney-holiday/tree-snow-b.glb',
  treeDecorated: 'kenney-holiday/tree-decorated-snow.glb',
  lantern: 'kenney-holiday/lantern.glb',
  bench: 'kenney-holiday/bench.glb',
  snowPile: 'kenney-holiday/snow-pile.glb',
  rocks: 'kenney-holiday/rocks-medium.glb',
  lights: 'kenney-holiday/lights-colored.glb',
  presentA: 'kenney-holiday/present-a-cube.glb',
  presentB: 'kenney-holiday/present-b-cube.glb',
  presentRound: 'kenney-holiday/present-a-round.glb',
  presentLong: 'kenney-holiday/present-b-rectangle.glb',
  snowman: 'kenney-holiday/snowman-hat.glb',
  candyCane: 'kenney-holiday/candy-cane-red.glb',
  // Tiny Treats · Homely House (CC0, Isa Lousberg). 텍스처 하나(tiny_treats_texture_1.png)를 같이 쓴다
  ttHouse: 'tinytreats/house.gltf',
  ttFence: 'tinytreats/fence_straight_long.gltf',
  ttFencePost: 'tinytreats/fence_post.gltf',
  ttMailbox: 'tinytreats/mailbox.gltf',
} as const;

export type ModelName = keyof typeof MODEL_FILES;

/** 처음에는 불러오지 않는 모델: 영상 촬영(?cinema)과 4장(지우·할머니)에만 쓴다. 4장은 들어가기 직전에 ensure로 받는다 */
const CINEMA_ONLY: readonly ModelName[] = ['jiwoo', 'grandma'];
/** 게임이 처음에 불러오는 모델 */
export const GAME_MODELS = (Object.keys(MODEL_FILES) as ModelName[]).filter((n) => !CINEMA_ONLY.includes(n));

export class Models {
  private constructor(
    private readonly loaded: Map<ModelName, GLTF>,
    readonly failed: ModelName[],
  ) {}

  /** 모두 불러온다. 실패한 것은 failed에 남기고 나머지로 계속한다 */
  static async load(names: readonly ModelName[] = GAME_MODELS, base = import.meta.env.BASE_URL): Promise<Models> {
    const loader = new GLTFLoader();
    const loaded = new Map<ModelName, GLTF>();
    const failed: ModelName[] = [];
    await Promise.all(
      names.map(async (n) => {
        try {
          loaded.set(n, await loader.loadAsync(`${base}models/${MODEL_FILES[n]}`));
        } catch {
          failed.push(n);
        }
      }),
    );
    return new Models(loaded, failed);
  }

  /** 모델이 하나도 없는 상태(기본 도형만 쓴다) */
  static none(): Models {
    return new Models(new Map(), []);
  }

  private pending = new Map<ModelName, Promise<void>>();

  /** 처음에 안 불러온 모델(예: 지우)을 필요한 장 직전에 더 불러온다. 같은 모델은 한 번만 받는다. 실패하면 기본 도형 */
  ensure(names: readonly ModelName[], base = import.meta.env.BASE_URL): Promise<void> {
    const loader = new GLTFLoader();
    return Promise.all(
      names
        .filter((n) => !this.loaded.has(n))
        .map((n) => {
          let p = this.pending.get(n);
          if (!p) {
            p = loader.loadAsync(`${base}models/${MODEL_FILES[n]}`).then(
              (g) => void this.loaded.set(n, g),
              () => void this.failed.push(n),
            );
            this.pending.set(n, p);
          }
          return p;
        }),
    ).then(() => undefined);
  }

  has(n: ModelName): boolean {
    return this.loaded.has(n);
  }

  /** 장면 복제(뼈대가 있는 모델도 안전하게). 없으면 null */
  clone(n: ModelName): THREE.Object3D | null {
    const g = this.loaded.get(n);
    return g ? SkeletonUtils.clone(g.scene) : null;
  }

  animations(n: ModelName): THREE.AnimationClip[] {
    return this.loaded.get(n)?.animations ?? [];
  }
}
