<template>
  <view class="scene" :class="{ rolling, reverse }" :style="motion" aria-hidden="true">
    <view class="aura" />
    <view class="orbit">
      <view class="satellite"><view class="bead" /></view>
    </view>
    <view class="shadow"><view class="contact" /></view>
    <view class="wave" />
    <view class="flight" @animationend.self="emit('land')">
      <view class="hover">
        <view class="spin">
          <view class="cube">
            <view v-for="side in sides" :key="side.value" class="side"
              :class="['side-' + side.value, { shown: side.value === face }]">
              <view class="shell" />
              <view class="face">
                <view v-for="spot in side.spots" :key="spot" :class="['pip', 'pip-' + spot]" />
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>
    <view class="glint star-a" />
    <view class="glint star-b" />
    <view class="glint star-c" />
    <view v-if="rolling" class="burst">
      <view v-for="ray in rays" :key="ray.id" class="ray" :style="ray.style">
        <view :class="ray.star ? 'spark glint' : 'spark dot'" />
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  face: { type: Number, required: true },
  from: { type: Number, required: true },
  duration: { type: Number, required: true },
  rolling: Boolean,
  reverse: Boolean
})
const emit = defineEmits(['land'])

// Opposite faces total seven. Each pose brings that face to the front before
// the common viewing tilt. The last spin frame must match the idle pose.
const sides = [
  { value: 1, spots: [5], x: -90, y: 0 },
  { value: 2, spots: [1, 9], x: 0, y: 180 },
  { value: 3, spots: [1, 5, 9], x: 0, y: -90 },
  { value: 4, spots: [1, 3, 7, 9], x: 0, y: 90 },
  { value: 5, spots: [1, 3, 5, 7, 9], x: 0, y: 0 },
  { value: 6, spots: [1, 3, 4, 6, 7, 9], x: 90, y: 0 }
]
const motion = computed(() => {
  const start = sides[props.from - 1]
  const end = sides[props.face - 1]
  const yaw = ((end.y - start.y + 540) % 360) - 180
  return {
    '--duration': props.duration + 'ms',
    '--start-x': start.x + 'deg', '--start-y': start.y + 'deg',
    '--end-x': end.x + 'deg', '--end-y': start.y + yaw + 'deg'
  }
})
const rays = Array.from({ length: 12 }, (_, i) => ({
  id: i, star: i % 3 === 0,
  style: { transform: 'rotate(' + (i * 30 + 13) + 'deg)', height: [49, 41, 46, 43, 48][i % 5] + '%' }
}))
</script>

<style scoped>
.scene {
  --paint: var(--accent-main);
  --shade: var(--accent-ink);
  --gleam: #ffd788;
  --spin: 720deg;
  --idle: 4.2s;
  --half: calc(var(--die-size) / 2);
  position: relative;
  width: var(--center-width);
  height: var(--center-width);
  overflow: visible;
  pointer-events: none;
  perspective: 760px;
  perspective-origin: 50% 46%;
}
@supports (color: color-mix(in srgb, red, white)) {
  .scene {
    --paint: color-mix(in srgb, var(--accent-main) 90%, #ec8032);
    --shade: color-mix(in srgb, var(--paint) 67%, #3b191b);
    --gleam: color-mix(in srgb, var(--paint) 32%, #fff4c9);
  }
}
.scene.reverse { --spin: -720deg; }
.aura, .orbit, .wave, .burst { position: absolute; inset: 0; border-radius: 50%; }
.aura { background: radial-gradient(closest-side, var(--gleam), var(--paint) 38%, transparent 100%); opacity: .19; }
/* Fixed sky layer. Only the bead has an independent, continuous orbit. */
.orbit {
  inset: 23% 1% 26%;
  border: 1px solid var(--paint);
  border-top-color: transparent;
  border-right-color: var(--gleam);
  transform: rotate(-27deg);
  opacity: .6;
}
.satellite {
  position: absolute;
  top: 50%; left: 50%;
  width: 100%; aspect-ratio: 1;
  transform: translate(-50%, -50%) scaleY(.52);
}
.bead { position: absolute; inset: 0; animation: orbit 7s linear infinite; }
.bead::before, .bead::after {
  content: ''; position: absolute; width: 6px; height: 11px; border-radius: 50%;
  top: 50%; left: -3px;
  background: var(--paint); box-shadow: 0 0 9px var(--paint);
}
.bead::after { top: 47%; left: auto; right: -2px; width: 4px; height: 8px; }
@keyframes orbit { to { transform: rotate(360deg); } }
.shadow { position: absolute; left: 18%; bottom: 7%; width: 64%; height: 17%; animation: breathe var(--idle) ease-in-out infinite; }
.contact { width: 100%; height: 100%; background: radial-gradient(ellipse, var(--shade), transparent 68%); }
@keyframes breathe {
  0%,100% { transform: scale(1); opacity: .32; }
  50% { transform: scale(.76); opacity: .16; }
}
.flight, .hover, .spin, .cube, .side {
  position: absolute; inset: 0; transform-style: preserve-3d;
}
.flight {
  width: var(--die-size); height: var(--die-size);
  top: calc(47% - var(--half)); left: calc(50% - var(--half));
}
.hover { transform: rotateX(-23deg) rotateY(-30deg) rotateZ(-8deg); animation: float-die var(--idle) ease-in-out infinite; }
@keyframes float-die {
  0%, 100% { transform: translateY(2%) rotateX(-23deg) rotateY(-33deg) rotateZ(-9deg); }
  50% { transform: translateY(-7%) rotateX(-30deg) rotateY(-18deg) rotateZ(4deg); }
}
.cube { transform: rotateX(var(--end-x)) rotateY(var(--end-y)); }
.side-1 { transform: rotateX(90deg); }
.side-2 { transform: rotateY(180deg); }
.side-3 { transform: rotateY(90deg); }
.side-4 { transform: rotateY(-90deg); }
.side-6 { transform: rotateX(-90deg); }
/* Inset layers fill the rounded corners where three faces meet. */
.shell, .side::before, .face {
  position: absolute; inset: 0; border-radius: 16%;
  background: var(--shade); backface-visibility: hidden;
}
.side::before { inset: 1.4%; content: ''; transform: translateZ(calc(var(--die-size) * .405)); border-radius: 11%; }
.shell { inset: .7%; transform: translateZ(calc(var(--die-size) * .467)); border-radius: 13%; background: var(--paint); }
.face {
  transform: translateZ(var(--half));
  background:
    radial-gradient(ellipse at 26% 0%, #fff5, transparent 62%),
    linear-gradient(145deg, var(--paint) 38%, var(--shade) 115%);
  box-shadow: inset 1px 1px 1px #ffffffe0, inset -1px -2px 2px #601e182e, inset 0 0 6px #fff6;
}
.rolling .face::after {
  position: absolute; inset: 0; content: ''; border-radius: inherit;
  background: linear-gradient(120deg, transparent 20%, #fff7 46%, transparent 67%);
  animation: sheen var(--duration) both;
}
@keyframes sheen {
  0%, 58%, 96%, 100% { opacity: 0; }
  71% { opacity: .84; }
}
.side-1 .face, .side-4 .face { background: linear-gradient(155deg, var(--gleam) -22%, var(--paint) 85%); }
.side-3 .face, .side-6 .face { background: linear-gradient(135deg, var(--paint) -15%, var(--shade) 93%); }
.pip {
  position: absolute; width: 16%; height: 16%; border-radius: 50%;
  background: linear-gradient(145deg, #fff8dc, #fff 70%);
  box-shadow: 0 1px 1px #fff6, inset 1px 2px 3px #57200f60, inset 0 0 1px #62210d65;
}
.pip-1, .pip-4, .pip-7 { left: 16%; }
.pip-3, .pip-6, .pip-9 { right: 16%; }
.pip-1, .pip-3 { top: 16%; }
.pip-4, .pip-6 { top: 42%; }
.pip-7, .pip-9 { bottom: 16%; }
.pip-5 { left: 42%; top: 42%; }
.side-1 .pip-5 { left: 36%; top: 36%; width: 28%; height: 28%; }
.glint {
  position: absolute; width: 8%; aspect-ratio: 1; color: var(--paint);
  background: currentColor;
  clip-path: polygon(50% 0, 60% 33%, 68% 40%, 100% 50%, 68% 59%, 60% 67%, 50% 100%, 40% 67%, 32% 59%, 0 50%, 32% 40%, 40% 33%);
}
.star-a, .star-b, .star-c { animation: glimmer 3.2s ease-in-out infinite; }
.star-a { top: 12%; right: 12%; }
.star-b { top: 30%; left: 8%; width: 5%; animation-delay: -1.3s; }
.star-c { bottom: 21%; right: 10%; width: 6%; animation-delay: -2.1s; }
@keyframes glimmer {
  0%,100% { opacity: .35; transform: scale(.55) rotate(-18deg); }
  50% { opacity: 1; transform: scale(1.12) rotate(18deg); }
}

/* Keep the idle motion running inside the toss so a tap never resets its phase. */
.rolling .flight { animation: toss var(--duration) both; }
.rolling .spin { animation: tumble var(--duration) both; }
.rolling .cube { animation: settle-face var(--duration) both; }
.rolling .contact { animation: contact var(--duration) both; }
.rolling .wave { border: 1px solid var(--paint); animation: impact var(--duration) both; }
@keyframes toss {
  0% { transform: translate3d(0,0,0); animation-timing-function: ease-out; }
  10% { transform: translate3d(0,7%,0) scale(.92); animation-timing-function: cubic-bezier(.16,.75,.38,1); }
  37% { transform: translate3d(-4%,-21%,35px); animation-timing-function: cubic-bezier(.52,0,.82,.37); }
  69% { transform: translate3d(2%,10%,0) scale(1.03,.96); animation-timing-function: ease-out; }
  81% { transform: translate3d(0,-5%,6px); animation-timing-function: ease-in-out; }
  94% { transform: translate3d(0,1%,0); }
  100% { transform: translate3d(0,0,0); }
}
@keyframes tumble {
  0% { transform: rotate3d(1,-.72,.48,0deg); }
  10% { transform: rotate3d(1,-.72,.48,calc(var(--spin) * -.016)); animation-timing-function: cubic-bezier(.32,.05,.38,1); }
  72% { transform: rotate3d(1,-.72,.48,calc(var(--spin) * 1.012)); animation-timing-function: ease-in-out; }
  86% { transform: rotate3d(1,-.72,.48,calc(var(--spin) * .996)); animation-timing-function: ease-out; }
  100% { transform: rotate3d(1,-.72,.48,var(--spin)); }
}
@keyframes settle-face {
  0%, 10% { transform: rotateX(var(--start-x)) rotateY(var(--start-y)); animation-timing-function: cubic-bezier(.34,.03,.28,1); }
  70%, 100% { transform: rotateX(var(--end-x)) rotateY(var(--end-y)); }
}
@keyframes contact {
  0%,100% { opacity: 1; transform: scale(1); }
  37% { opacity: .26; transform: scale(.62); }
  69% { opacity: 1; transform: scale(1.34); }
  81% { opacity: .72; transform: scale(.88); }
}
@keyframes impact {
  0%, 66% { transform: scale(.5); opacity: 0; }
  70% { transform: scale(.58); opacity: .8; animation-timing-function: ease-out; }
  100% { transform: scale(1.06); opacity: 0; }
}
.ray { position: absolute; left: 50%; bottom: 50%; width: 0; transform-origin: center bottom; }
.spark { position: absolute; width: 12px; height: 12px; margin-left: -6px; animation: scatter var(--duration) both; }
.dot { width: 5px; height: 5px; margin-left: -2.5px; border-radius: 50%; background: var(--paint); }
.ray:nth-child(even) .spark { color: #ffad35; background-color: #ffad35; }
@keyframes scatter {
  0%, 65% { opacity: 0; transform: translateY(42px) scale(.2); }
  70% { opacity: 1; transform: translateY(34px) scale(.75); animation-timing-function: ease-out; }
  83% { opacity: 1; transform: translateY(4px) scale(1.12); }
  100% { opacity: 0; transform: translateY(-3px) scale(.3); }
}
@supports not (transform-style: preserve-3d) {
  .hover, .cube, .side.shown, .face { transform: none; animation: none; }
  .side { display: none; }
  .side.shown { display: block; }
  .rolling .cube { animation: none; }
  .rolling .spin { animation: spin-flat var(--duration) ease-in-out; }
}
@keyframes spin-flat { to { transform: rotate(var(--spin)); } }
@media (prefers-reduced-motion: reduce) {
  .scene .hover, .scene .shadow, .scene .glint, .scene .bead,
  .scene .flight, .scene .spin, .scene .cube, .scene .contact,
  .scene .wave, .scene .spark { animation: none; }
  .burst, .wave, .rolling .face::after { display: none; }
}
</style>
