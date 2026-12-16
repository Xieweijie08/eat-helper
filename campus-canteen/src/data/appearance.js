export const themes = [
  { id: 'orange', label: '暖橙', color: '#e4663e', base: '#efe3d2' },
  { id: 'jade', label: '青绿', color: '#438671', base: '#d6e6d9' },
  { id: 'ocean', label: '海盐蓝', color: '#4d7cae', base: '#dce8f1' },
  { id: 'plum', label: '梅子紫', color: '#94638f', base: '#ebdeeb' },
  { id: 'amber', label: '麦芽金', color: '#aa7628', base: '#f2e5c7' },
  { id: 'rose', label: '山茶红', color: '#b34c5d', base: '#f4dfe0' }
]
const defaultTheme = themes[0]

export function parseHex(value) {
  const text = typeof value === 'string' ? value.trim().replace(/^#/, '') : ''
  return /^[0-9a-f]{6}$/i.test(text) ? '#' + text.toLowerCase() : ''
}

export function normalizeAppearance(data) {
  return {
    theme: data.theme === 'custom' || themes.some(theme => theme.id === data.theme) ? data.theme : defaultTheme.id,
    mode: data.mode === 'dark' ? 'dark' : 'light',
    customAccent: parseHex(data.customAccent) || defaultTheme.color,
    customBase: parseHex(data.customBase) || defaultTheme.base
  }
}

export function themeLabel(id) {
  return id === 'custom' ? '自定义' : (themes.find(theme => theme.id === id) || defaultTheme).label
}

function rgb(hex) {
  return [1, 3, 5].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16))
}

function mix(from, to, amount) {
  const end = rgb(to)
  return '#' + rgb(from).map((channel, index) =>
    Math.round(channel + (end[index] - channel) * amount).toString(16).padStart(2, '0')
  ).join('')
}

function luminance(color) {
  const [r, g, b] = rgb(color).map(channel => {
    const value = channel / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a, b) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (values[0] + 0.05) / (values[1] + 0.05)
}

function readable(color, backgrounds, toward) {
  for (let step = 0; step < 10; step++) {
    const candidate = mix(color, toward, step / 10)
    if (backgrounds.every(background => contrast(candidate, background) >= 4.7)) return candidate
  }
  return toward
}

export function appearanceTokens(appearance) {
  const { theme, mode, customAccent, customBase } = normalizeAppearance(appearance)
  const palette = theme === 'custom'
    ? { color: customAccent, base: customBase }
    : themes.find(item => item.id === theme)
  const dark = mode === 'dark'
  const base = dark ? mix('#151516', palette.base, 0.075) : mix('#fdfcf9', palette.base, 0.29)
  const surface = dark ? mix('#202022', palette.base, 0.055) : '#fffefd'
  const inset = dark ? mix('#2b2b2e', palette.base, 0.06) : mix('#fcfaf7', palette.base, 0.24)
  const tint = mix(surface, palette.color, dark ? 0.21 : 0.125)
  const ink = dark ? '#f6f2ed' : '#241d19'
  const backgrounds = [surface, base, tint, inset]
  const toward = dark ? '#ffffff' : '#171411'

  return {
    '--page-bg': base,
    '--surface': surface,
    '--surface-alt': inset,
    '--line': dark ? mix('#454548', palette.base, 0.035) : mix('#eee8df', palette.base, 0.20),
    '--ink': ink,
    '--muted': readable(dark ? '#c5bdb4' : '#675a50', backgrounds, toward),
    '--accent-main': palette.color,
    '--accent-ink': readable(palette.color, backgrounds, toward),
    '--accent-tint': tint,
    '--price-ink': readable(dark ? '#ffa48e' : '#a73524', backgrounds, toward),
    '--rating-ink': readable(dark ? '#f7c780' : '#80531d', backgrounds, toward),
    '--food-sage': dark ? '#293a33' : '#e5f0e2',
    '--food-sky': dark ? '#2b3748' : '#e4eef9',
    '--food-gold': dark ? '#403629' : '#fcf0d8',
    '--food-coral': dark ? '#44302f' : '#fbe6de',
    '--image-bg': dark ? '#403b39' : '#eee2d5',
    '--chip-shadow': dark ? '0 3px 9px rgba(0,0,0,.24)' : '0 3px 9px rgba(75,46,24,.08)',
    '--card-shadow': dark ? '0 4px 14px rgba(0,0,0,.15)' : '0 4px 14px rgba(68,39,21,.04)',
    '--sheet-scrim': dark ? 'rgba(0,0,0,.66)' : 'rgba(34,24,18,.46)'
  }
}
