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
