// 웹 렉 줄이기(2026-12-17). export_presets.cfg의 html/head_include에 같은 내용이 한 줄로 들어 있다(고치면 둘 다).
// 1) 뼈로 움직인 꼭짓점 버퍼에 DYNAMIC_DRAW 힌트를 주면 윈도우 브라우저(ANGLE D3D11)가 매 프레임 되읽느라 약 30 ms 기다린다 → DYNAMIC_COPY
// 2) 화면을 내보낼 때마다 묻는 켜짐 상태·프로그램 확인도 그래픽 쪽 답을 기다리게 한다 → 켜고 끌 때 적어 두고 바로 답한다
// 3) 엔진은 소재마다 「모든 빛이 다 있는」 셰이더를 먼저 하나씩 만든다(윈도우에서 하나에 2~3초, 장 하나에 25개 넘게). 이 게임은 손전등(SpotLight3D)·면 조명이
//    없어서 그 셰이더로는 한 번도 그리지 않는다 → 빈 셰이더로 바꿔 건너뛴다. SpotLight3D·AreaLight3D를 새로 쓰면 이 부분을 빼야 한다(test_web_head가 지킨다)
(function () {
  if (!window.WebGL2RenderingContext) return;
  var P = WebGL2RenderingContext.prototype;
  var get = P.getParameter, on = P.enable, off = P.disable, del = P.deleteProgram, data = P.bufferData, src = P.shaderSource;
  var CAPS = { 3089: 1, 3042: 1, 2884: 1, 2929: 1 };
  function caps(c) { return c.__caps || (c.__caps = { 3089: false, 3042: false, 2884: false, 2929: false }); }
  P.enable = function (c) { if (CAPS[c]) caps(this)[c] = true; on.call(this, c); };
  P.disable = function (c) { if (CAPS[c]) caps(this)[c] = false; off.call(this, c); };
  P.getParameter = function (p) { return CAPS[p] ? caps(this)[p] : get.call(this, p); };
  P.deleteProgram = function (p) { if (p) p.__gone = true; del.call(this, p); };
  P.isProgram = function (p) { return !!p && !p.__gone; };
  P.bufferData = function () {
    if (arguments[0] === 34962 && arguments[2] === 35048) arguments[2] = 35050;
    data.apply(this, arguments);
  };
  P.shaderSource = function (s, t) {
    if (t.indexOf('#define USE_RADIANCE_MAP') > 0 && t.indexOf('#define BASE_PASS') > 0 && t.indexOf('#define DISABLE_LIGHT_SPOT') < 0) {
      t = this.getShaderParameter(s, 35663) === 35632
        ? '#version 300 es' + String.fromCharCode(10) + 'precision highp float; out vec4 c; void main() { c = vec4(0.0); }'
        : '#version 300 es' + String.fromCharCode(10) + 'void main() { gl_Position = vec4(0.0); }';
    }
    src.call(this, s, t);
  };
})();
