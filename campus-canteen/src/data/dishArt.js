// Illustrated category placeholders, never stored or uploaded as dish photos.
const styles = [
  ['wrap', /卷菜|灌饼|卷饼/],
  ['bread', /夹馍|肉饼|土豆片拌饼/],
  ['egg', /^(卤鸡?蛋|煎蛋|鸡蛋)/],
  ['skewers', /炸串|五星串|鸡柳棒|烤串/],
  ['dumplings', /饺|馄饨|抄手/],
  ['burger', /汉堡|腿堡/],
  ['soup', /汤($|[+＋])|粥|煮馍|泡馍/],
  ['noodles', /面|米线|粉带|土豆粉|拌粉|酸辣粉|凉皮/],
  ['bun', /^馍$|饼|包子/],
  ['rice', /饭|快餐/],
  ['tofu', /豆腐|豆干|花干/],
  ['meat', /肉|鸡|牛|猪|鸭|烤|肠|排|鱼/]
]
function illustration(dish) {
  const style = styles.find(([, pattern]) => pattern.test(dish.name))?.[0]
  return style || (dish.category === '面食' ? 'noodles' : 'greens')
}

export function dishArt(dish) {
  return '/static/food/' + illustration(dish) + '.svg'
}

const tones = {
  wrap: 'sage', greens: 'sage', rice: 'sage', noodles: 'gold', bread: 'gold',
  egg: 'gold', burger: 'gold', meat: 'coral', skewers: 'coral', tofu: 'coral'
}

export function dishTone(dish) {
  return dish.image ? '' : 'food-' + (tones[illustration(dish)] || 'sky')
}
