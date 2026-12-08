# 시험 함수가 쓰는 작은 비교 도구(vitest expect 대신).
class_name TestCase
extends RefCounted

var failures: PackedStringArray = []


func eq(actual: Variant, expected: Variant, what: String = "") -> void:
	if actual != expected:
		failures.append("%s 기대 %s, 실제 %s" % [what, str(expected), str(actual)])


func near(actual: float, expected: float, what: String = "", digits: int = 2) -> void:
	# vitest toBeCloseTo(기본 2자리): |a-b| < 10^-digits / 2
	if absf(actual - expected) >= pow(10.0, -digits) / 2.0:
		failures.append("%s 기대 ≈%s, 실제 %s" % [what, str(expected), str(actual)])


func truthy(v: bool, what: String = "") -> void:
	if not v:
		failures.append("%s 참이어야 함" % what)


## 깊은 비교: 숫자는 tol 안이면 같다(웹판 64비트 계산과 삼각함수 마지막 자리 차이 허용)
func close_deep(actual: Variant, expected: Variant, what: String = "", tol: float = 1e-9) -> bool:
	var msg: String = _diff(actual, expected, what, tol)
	if msg != "":
		failures.append(msg)
		return false
	return true


func _diff(a: Variant, e: Variant, path: String, tol: float) -> String:
	var ta: int = typeof(a)
	var te: int = typeof(e)
	var num_a: bool = ta == TYPE_FLOAT or ta == TYPE_INT
	var num_e: bool = te == TYPE_FLOAT or te == TYPE_INT
	if num_a and num_e:
		var fa: float = a
		var fe: float = e
		if absf(fa - fe) <= tol * maxf(1.0, absf(fe)):
			return ""
		return "%s 기대 %.12f, 실제 %.12f" % [path, fe, fa]
	if te == TYPE_DICTIONARY:
		if ta != TYPE_DICTIONARY:
			return "%s 기대 Dictionary, 실제 %s" % [path, str(a)]
		var da: Dictionary = a
		var de: Dictionary = e
		for k: Variant in de:
			if not da.has(k):
				return "%s.%s 없음" % [path, str(k)]
			var m: String = _diff(da[k], de[k], "%s.%s" % [path, str(k)], tol)
			if m != "":
				return m
		for k: Variant in da:
			if not de.has(k):
				return "%s.%s 남는 값 %s" % [path, str(k), str(da[k])]
		return ""
	if te == TYPE_ARRAY:
		if not (a is Array):
			return "%s 기대 Array, 실제 %s" % [path, str(a)]
		var aa: Array = a
		var ae: Array = e
		if aa.size() != ae.size():
			return "%s 길이 기대 %d, 실제 %d" % [path, ae.size(), aa.size()]
		for i: int in ae.size():
			var m: String = _diff(aa[i], ae[i], "%s[%d]" % [path, i], tol)
			if m != "":
				return m
		return ""
	if a != e:
		return "%s 기대 %s, 실제 %s" % [path, str(e), str(a)]
	return ""


static func fixture(name: String) -> Dictionary:
	return JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/%s.json" % name))
