# 웹판 TypeScript 문법을 1:1로 옮기기 위한 작은 도구.
# 웹판은 상태를 바꾸지 않고 { ...s, key: v }로 새 객체를 만든다 → with_()가 같은 얕은 복사를 한다.
class_name JS
extends RefCounted


## { ...d, ...patch } (얕은 복사)
static func with_(d: Dictionary, patch: Dictionary) -> Dictionary:
	var o: Dictionary = d.duplicate()
	o.merge(patch, true)
	return o


## arr.find((o) => o[key] === v) ?? {}  (없으면 빈 Dictionary)
static func find_by(arr: Array, key: String, v: Variant) -> Dictionary:
	for o: Dictionary in arr:
		if o.get(key) == v:
			return o
	return {}


static func index_by(arr: Array, key: String, v: Variant) -> int:
	for i: int in arr.size():
		if (arr[i] as Dictionary).get(key) == v:
			return i
	return -1


## Math.sign
static func sign(v: float) -> float:
	return signf(v)


## a - b를 -π~π로
static func angle_delta(a: float, b: float) -> float:
	var d: float = a - b
	while d > PI:
		d -= 2.0 * PI
	while d < -PI:
		d += 2.0 * PI
	return d


## arr.sort((a, b) => a[key] - b[key]) — 같은 값은 원래 순서 유지(웹판 Array.sort는 안정 정렬)
static func stable_sort_by(arr: Array, key: String) -> Array:
	var idx: Array = []
	for i: int in arr.size():
		idx.append([float(arr[i][key]), i, arr[i]])
	idx.sort_custom(func(a: Array, b: Array) -> bool: return a[0] < b[0] or (a[0] == b[0] and a[1] < b[1]))
	var out: Array = []
	for e: Array in idx:
		out.append(e[2])
	return out
