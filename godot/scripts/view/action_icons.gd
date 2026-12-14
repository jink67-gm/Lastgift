# 행동 그림(웹판 src/ui/actionIcons.ts의 직접 만든 SVG 그대로). 글 대신 그림으로 「지금 누르면 무슨 일이 일어나는지」 보여 준다.
class_name ActionIcons
extends RefCounted

const SVG: Dictionary = {
	"pick": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 44c-5-5-9-11-9-15 0-2 2-3 4-2l5 5V13a3 3 0 0 1 6 0v12V9a3 3 0 0 1 6 0v16V11a3 3 0 0 1 6 0v14-9a3 3 0 0 1 6 0v18c0 7-4 12-10 13h-6c-4 0-6-1-8-3z" fill="#fff" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><path d="M52 30V8m-7 7 7-7 7 7" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	"drop": '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="16" y="26" width="24" height="20" rx="2" fill="#e05252" stroke="#1b2433" stroke-width="2.5"/><path d="M28 26v20M16 34h24" stroke="#ffd84a" stroke-width="3"/><path d="M50 8v30m-7-7 7 7 7-7" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 54h48" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>',
	"tooHeavy": '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="14" y="30" width="36" height="18" rx="2" fill="#8a6a4a" stroke="#1b2433" stroke-width="2.5"/><circle cx="10" cy="30" r="7" fill="#fff" stroke="#1b2433" stroke-width="2.5"/><circle cx="54" cy="30" r="7" fill="#fff" stroke="#1b2433" stroke-width="2.5"/><path d="M24 20h16" stroke="#ffd84a" stroke-width="4" stroke-linecap="round"/><path d="M20 14l-4 6 4 6M44 14l4 6-4 6" fill="none" stroke="#ffd84a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	"blocked": '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="16" y="22" width="24" height="20" rx="2" fill="#e05252" stroke="#1b2433" stroke-width="2.5"/><circle cx="44" cy="40" r="13" fill="#1b2433" stroke="#fff" stroke-width="3"/><path d="M38 34l12 12M50 34 38 46" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>',
	"swap": '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="18" cy="32" r="10" fill="#fff" stroke="#1b2433" stroke-width="2.5"/><circle cx="46" cy="32" r="10" fill="#ffd84a" stroke="#1b2433" stroke-width="2.5"/><path d="M14 16c6-8 30-8 36 0m0 0-1-8m1 8-8 1M50 48c-6 8-30 8-36 0m0 0 1 8m-1-8 8-1" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	"latch": '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="10" width="26" height="44" rx="2" fill="#8a6a4a" stroke="#1b2433" stroke-width="2.5"/><path d="M36 30h16" stroke="#ffd84a" stroke-width="6" stroke-linecap="round"/><circle cx="52" cy="30" r="6" fill="none" stroke="#ffd84a" stroke-width="4"/></svg>',
	"door": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 8h22v48H12z" fill="#3b3f4a"/><path d="M12 8l20 6v46l-20-4z" fill="#8a6a4a" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><path d="M40 32h16m-6-6 6 6-6 6" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	"map": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 14l16-5 16 5 16-5v41l-16 5-16-5-16 5z" fill="#fffdf3" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><path d="M24 9v41M40 14v41" stroke="#1b2433" stroke-width="2" opacity="0.5"/><path d="M14 44c6-4 6-12 14-14s10-8 18-12" fill="none" stroke="#e0342f" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="1 6"/><circle cx="46" cy="18" r="4" fill="#4a9be8" stroke="#1b2433" stroke-width="2"/></svg>',
	"mapClose": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 10l14-4 14 4 14-4v30l-14 4-14-4-14 4z" fill="#fffdf3" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round" opacity="0.8"/><path d="M32 40v16m-7-7 7 7 7-7" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	"signal": '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="#2f9a4a" stroke="#fff" stroke-width="3"/><g transform="translate(8 6) scale(0.75)"><path d="M20 44c-5-5-9-11-9-15 0-2 2-3 4-2l5 5V13a3 3 0 0 1 6 0v12V9a3 3 0 0 1 6 0v16V11a3 3 0 0 1 6 0v14-9a3 3 0 0 1 6 0v18c0 7-4 12-10 13h-6c-4 0-6-1-8-3z" fill="#fff" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/></g></svg>',
	"snowball": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 44c-5-5-9-11-9-15 0-2 2-3 4-2l5 5V13a3 3 0 0 1 6 0v12V9a3 3 0 0 1 6 0v16V11a3 3 0 0 1 6 0v14-9a3 3 0 0 1 6 0v18c0 7-4 12-10 13h-6c-4 0-6-1-8-3z" fill="#fff" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><circle cx="44" cy="16" r="11" fill="#fbfdff" stroke="#1b2433" stroke-width="2.5"/><path d="M38 13c2-2 5-3 8-2" fill="none" stroke="#9fb6d6" stroke-width="2" stroke-linecap="round"/></svg>',
	"throw": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 46C20 14 44 10 54 30" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 7"/><path d="M47 28l7 3 2-8" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="46" r="10" fill="#fff" stroke="#1b2433" stroke-width="2.5"/><path d="M14 36v20M5 43h18" stroke="#d23a3a" stroke-width="3"/></svg>',
	"plug": '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="22" y="8" width="20" height="22" rx="4" fill="#fff" stroke="#1b2433" stroke-width="2.5"/><path d="M28 30v8M36 30v8" stroke="#1b2433" stroke-width="3"/><path d="M50 14v18m-6-6 6 6 6-6" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><rect x="18" y="44" width="28" height="12" rx="3" fill="#3b3f4a"/><path d="M28 46v6M36 46v6" stroke="#fff" stroke-width="3"/></svg>',
	"crank": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 10a22 22 0 1 1-20 13" fill="none" stroke="#ffd84a" stroke-width="5" stroke-linecap="round"/><path d="M6 16l6 8 8-6" fill="none" stroke="#ffd84a" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="32" r="6" fill="#fff" stroke="#1b2433" stroke-width="2.5"/><path d="M32 32l12-10" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="45" cy="21" r="5" fill="#d23a3a" stroke="#1b2433" stroke-width="2"/></svg>',
	"switch": '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="12" y="30" width="40" height="26" rx="6" fill="#f2efe6" stroke="#1b2433" stroke-width="2.5"/><circle cx="32" cy="43" r="8" fill="#d23a3a" stroke="#1b2433" stroke-width="2.5"/><path d="M32 6v18m-6-6 6 6 6-6" fill="none" stroke="#ffd84a" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	"peek": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M6 32c8-12 17-18 26-18s18 6 26 18c-8 12-17 18-26 18S14 44 6 32z" fill="#fff" stroke="#1b2433" stroke-width="2.5"/><circle cx="32" cy="32" r="9" fill="#2f6fd0" stroke="#1b2433" stroke-width="2.5"/><circle cx="32" cy="32" r="4" fill="#1b2433"/></svg>',
	"bag": '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="12" y="30" width="40" height="24" rx="5" fill="#8a5a3a" stroke="#1b2433" stroke-width="2.5"/><path d="M14 30l6-8h24l6 8" fill="#7a4a2e" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 6v12M22 10l4 8M42 10l-4 8" stroke="#ffd84a" stroke-width="4" stroke-linecap="round"/></svg>',
	"give": '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="24" r="14" fill="#dff0ff" stroke="#1b2433" stroke-width="2.5"/><rect x="22" y="36" width="20" height="6" rx="2" fill="#7a4a2e" stroke="#1b2433" stroke-width="2"/><path d="M8 50c8 0 14-6 24-6s16 6 24 6" fill="none" stroke="#ffd84a" stroke-width="5" stroke-linecap="round"/></svg>',
	"key": '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="20" cy="32" r="11" fill="none" stroke="#ffd84a" stroke-width="6"/><path d="M31 32h26M49 32v9M56 32v7" fill="none" stroke="#ffd84a" stroke-width="6" stroke-linecap="round"/><path d="M8 12l3 6M16 8v6M24 12l-3 6" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>',
	"unlock": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 30V20a12 12 0 0 1 23-5" fill="none" stroke="#c9d3de" stroke-width="6" stroke-linecap="round"/><rect x="10" y="30" width="30" height="26" rx="4" fill="#d8a34e" stroke="#1b2433" stroke-width="2.5"/><circle cx="25" cy="41" r="3.5" fill="#1b2433"/><path d="M25 44v6" stroke="#1b2433" stroke-width="3" stroke-linecap="round"/><path d="M44 40h14m-6-6 6 6-6 6" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	"push": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M4 56h56" stroke="#fff" stroke-width="4" stroke-linecap="round"/><rect x="26" y="30" width="26" height="26" fill="#a5774d" stroke="#1b2433" stroke-width="2.5"/><path d="M30 38h18M30 48h18" stroke="#7a5534" stroke-width="2.5"/><circle cx="12" cy="24" r="5" fill="#fff"/><path d="M12 30l2 12-6 14M14 42l6 14M12 33l12 3" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M30 20h24m0 0-7-6m7 6-7 6" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	"climb": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M4 56h56" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M26 56V30M34 56V30M22 36h16M22 48h16" stroke="#8a6a4a" stroke-width="4" stroke-linecap="round"/><rect x="8" y="42" width="14" height="14" fill="#a5774d" stroke="#1b2433" stroke-width="2.5"/><path d="M14 36C16 16 40 8 50 26m0 0 2-9m-2 9-9-2" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	"shovel": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M40 8 22 40" stroke="#8a6a4a" stroke-width="5" stroke-linecap="round"/><path d="M36 6h12" stroke="#1b2433" stroke-width="5" stroke-linecap="round"/><path d="M14 36l14 8-6 12c-4 4-12 0-14-4z" fill="#9aa7b4" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><path d="M50 30v18m-6-6 6 6 6-6" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	"dig": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M6 56c6-14 20-18 30-10s14 10 22 10z" fill="#fbfdff" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><path d="M46 6 30 34" stroke="#8a6a4a" stroke-width="5" stroke-linecap="round"/><path d="M22 30l14 8-6 10c-4 3-11 0-12-4z" fill="#9aa7b4" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><circle cx="14" cy="22" r="4" fill="#fbfdff" stroke="#1b2433" stroke-width="2"/><circle cx="8" cy="34" r="3" fill="#fbfdff" stroke="#1b2433" stroke-width="2"/></svg>',
	"rein": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 18c8-8 18-8 22 2" fill="none" stroke="#6b4a2e" stroke-width="4" stroke-linecap="round"/><path d="M18 12l-4-8M26 11l3-8" stroke="#6b4a2e" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="24" cy="36" rx="14" ry="9" fill="none" stroke="#c0392b" stroke-width="6"/><circle cx="24" cy="47" r="5" fill="#e2b83a" stroke="#1b2433" stroke-width="2"/><path d="M37 34c8-2 14 4 20 14" fill="none" stroke="#c0392b" stroke-width="4" stroke-linecap="round"/></svg>',
	"grip": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M4 40h18M42 40h18" stroke="#e8742a" stroke-width="8" stroke-linecap="round"/><path d="M22 36l5-3M22 40h6M22 44l5 3M42 36l-5-3M42 40h-6M42 44l-5 3" stroke="#d9824a" stroke-width="2.5" stroke-linecap="round"/><path d="M8 20h14m0 0-6-5m6 5-6 5M56 20H42m0 0 6-5m-6 5 6 5" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	"tape": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M4 52h56" stroke="#e8742a" stroke-width="8" stroke-linecap="round"/><rect x="26" y="45" width="12" height="14" rx="2" fill="#1b1d22" stroke="#fff" stroke-width="2"/><circle cx="32" cy="22" r="14" fill="#1b1d22" stroke="#fff" stroke-width="2.5"/><circle cx="32" cy="22" r="6" fill="#e9e2d0" stroke="#1b2433" stroke-width="2"/><path d="M52 12a22 22 0 0 1 0 20m0 0 1-8m-1 8-7-3" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	"fuse": '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="16" y="22" width="32" height="14" rx="6" fill="#dff3ff" stroke="#1b2433" stroke-width="2.5"/><rect x="10" y="21" width="10" height="16" rx="3" fill="#c9ced6" stroke="#1b2433" stroke-width="2.5"/><rect x="44" y="21" width="10" height="16" rx="3" fill="#c9ced6" stroke="#1b2433" stroke-width="2.5"/><path d="M20 29h24" stroke="#f0b429" stroke-width="2.5"/><path d="M32 42v14m-6-6 6 6 6-6" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	"brush": '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="16" y="30" width="26" height="28" rx="4" fill="#9aa1a8" stroke="#1b2433" stroke-width="2.5"/><path d="M25 42v6M33 42v6" stroke="#1b2433" stroke-width="3"/><path d="M12 30c2-8 8-10 14-8 4-6 12-4 14 2 4 0 6 4 4 6z" fill="#fbfdff" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><path d="M48 10c6 4 8 10 6 16M54 26l-6-2m6 2 2-6" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="36" r="3" fill="#fbfdff"/><circle cx="56" cy="44" r="2.5" fill="#fbfdff"/></svg>',
	"probe": '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="12" y="20" width="18" height="36" rx="6" fill="#f0c020" stroke="#1b2433" stroke-width="2.5"/><rect x="16" y="28" width="10" height="8" rx="1" fill="#9cff8a" stroke="#1b2433" stroke-width="2"/><path d="M21 20V8" stroke="#1b2433" stroke-width="4" stroke-linecap="round"/><path d="M44 8l-8 18h10l-6 20 16-24H44l6-14z" fill="#ffd84a" stroke="#1b2433" stroke-width="2" stroke-linejoin="round"/></svg>',
	"bulb": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6c9 8 12 18 8 28H24C20 24 23 14 32 6z" fill="#3a7ae0" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><rect x="24" y="34" width="16" height="12" rx="2" fill="#2a6a3a" stroke="#1b2433" stroke-width="2.5"/><path d="M12 50a22 10 0 0 0 40 0m0 0-2-7m2 7-7 1" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	"shake": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 18h44l-4 10H14z" fill="#d23a3a" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><path d="M22 18l-2 10M32 18v10M42 18l2 10" stroke="#fff" stroke-width="4"/><path d="M32 28v28" stroke="#8a6a4a" stroke-width="5" stroke-linecap="round"/><path d="M16 40l-6 5 6 5M48 40l6 5-6 5" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	"bell": '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 10c-10 0-15 8-15 18v10l-5 7h40l-5-7V28c0-10-5-18-15-18z" fill="#f2c14a" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><circle cx="32" cy="50" r="5" fill="#f2c14a" stroke="#1b2433" stroke-width="2.5"/><path d="M8 20c-3 5-3 11 0 16M56 20c3 5 3 11 0 16" fill="none" stroke="#ffd84a" stroke-width="3.5" stroke-linecap="round"/></svg>',
	"none": '<svg viewBox="0 0 64 64" aria-hidden="true" opacity="0.55"><path d="M20 44c-5-5-9-11-9-15 0-2 2-3 4-2l5 5V13a3 3 0 0 1 6 0v12V9a3 3 0 0 1 6 0v16V11a3 3 0 0 1 6 0v14-9a3 3 0 0 1 6 0v18c0 7-4 12-10 13h-6c-4 0-6-1-8-3z" fill="#fff" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/></svg>',
}

## 2장 운반 행동 → 그림
const SEWING: Dictionary = {"grab": "pick", "handover": "swap", "release": "drop", "latch": "latch", "door": "door", "climb": "climb", "push": "push", "search": "key", "throwKey": "throw", "pickKey": "key", "unlock": "unlock", "none": "none"}

static var _cache: Dictionary = {}


static func sewing_icon(kind: String) -> String:
	return SEWING.get(kind, "none")


## 그림 → 텍스처(px 크기, 한 번 만들면 다시 쓴다)
static func texture(icon: String, px: int = 64) -> Texture2D:
	var key: String = "%s@%d" % [icon, px]
	if not _cache.has(key):
		var img: Image = Image.new()
		img.load_svg_from_string(SVG.get(icon, SVG["none"]), px / 64.0)
		_cache[key] = ImageTexture.create_from_image(img)
	return _cache[key]


## 장마다 「지금 행동하면 무엇을 하나」(규칙 코어 plan_action 결과) → 그림. 웹판 각 장의 iconOf
const CH4_HOLD: Dictionary = {"push": "push", "dig": "dig", "grip": "grip", "tape": "tape", "fuse": "fuse", "brush": "brush", "bulb": "bulb"}
const FINALE_HOLD: Dictionary = {"hang": "bell", "brush": "brush", "rein": "rein", "lift": "grip", "wrap": "tape"}


static func of_ch0(a: Dictionary) -> String:
	match String(a["kind"]):
		"pick", "drop", "blocked", "dig", "shake", "give", "snowball", "throw", "bell":
			return a["kind"]
		"sewing":
			return sewing_icon(a["sub"]["kind"])
		"calm":
			return "rein"
	return "none"


static func of_ch1(a: Dictionary) -> String:
	match String(a["kind"]):
		"pick", "blocked", "snowball", "throw":
			return a["kind"]
		"drop", "place":
			return "drop"
		"map":
			return "map" if a["open"] else "mapClose"
		"gate":
			return "latch"
		"porchSwitch":
			return "switch"
	return "none"


static func of_ch3(a: Dictionary) -> String:
	match String(a["kind"]):
		"pick", "drop", "throw":
			return a["kind"]
		"held":
			return "blocked"
	return "none"


static func of_ch4(a: Dictionary) -> String:
	match String(a["kind"]):
		"pick", "take":
			return "pick"
		"drop", "stow":
			return "drop"
		"hold":
			return CH4_HOLD.get(a["hold"], "none")
		"plugIn":
			return "plug"
		"probe", "switch":
			return a["kind"]
		"notYet", "needPower", "blocked":
			return "blocked"
	return "none"


static func of_finale(a: Dictionary) -> String:
	match String(a["kind"]):
		"pick", "take":
			return "pick"
		"drop", "putScrap":
			return "drop"
		"hold":
			return FINALE_HOLD.get(a["hold"], "none")
		"peek":
			return "peek"
		"takeScrap":
			return "bag"
		"pull":
			return "rein"
		"timer":
			return "switch"
		"deliver":
			return "give"
		"notYet":
			return "blocked"
	return "none"
