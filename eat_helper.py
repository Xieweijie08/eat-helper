import streamlit as st
import random

# ---------------------- 页面基础设置 ----------------------
st.set_page_config(
    page_title="今天吃什么｜陕科大干饭助手",
    page_icon="🍜",
    layout="wide"
)

# ---------------------- 食堂菜品数据（沁园1/2/3，馨园） ----------------------
food_data = {
    "沁园一餐厅":[
  {"name": "油饼卷菜", "price": 3.5, "taste": ["咸香"], "type": "小吃"},
  {"name": "八宝辣子夹馍", "price": 3.5, "taste": ["香辣"], "type": "小吃"},
  {"name": "馍", "price": 1.5, "taste": ["清淡"], "type": "小吃"},
  {"name": "素菜（炸串）", "price": 1, "taste": ["咸香"], "type": "自选菜"},
  {"name": "煎蛋（炸串）", "price": 1.5, "taste": ["咸香"], "type": "自选菜"},
  {"name": "培根（炸串）", "price": 2, "taste": ["咸香"], "type": "自选菜"},
  {"name": "蟹棒（炸串）", "price": 2, "taste": ["鲜"], "type": "自选菜"},
  {"name": "鱼豆腐（炸串）", "price": 2, "taste": ["鲜"], "type": "自选菜"},
  {"name": "大面筋（炸串）", "price": 2.5, "taste": ["咸香"], "type": "自选菜"},
  {"name": "鸡柳（炸串）", "price": 2.5, "taste": ["咸香"], "type": "自选菜"},
  {"name": "骨连（炸串）", "price": 2.5, "taste": ["咸香"], "type": "自选菜"},
  {"name": "淀粉肠（炸串）", "price": 2.5, "taste": ["咸香"], "type": "自选菜"},
  {"name": "鸡排（炸串）", "price": 3, "taste": ["咸香"], "type": "自选菜"},
  {"name": "牛排（炸串）", "price": 3, "taste": ["咸香"], "type": "自选菜"},
  {"name": "弹力肠（炸串）", "price": 3, "taste": ["咸香"], "type": "自选菜"},
  {"name": "五星串", "price": 3, "taste": ["咸香"], "type": "自选菜"},
  {"name": "里脊肉（炸串）", "price": 3, "taste": ["咸香"], "type": "自选菜"},
  {"name": "鸡柳棒", "price": 3, "taste": ["咸香"], "type": "自选菜"},
  {"name": "凉鱼", "price": 5, "taste": ["麻辣", "清淡"], "type": "小吃"},
  {"name": "牛肉饸饹面（大碗）", "price": 15, "taste": ["咸香", "鲜"], "type": "面食"},
  {"name": "牛肉饸饹面（小碗）", "price": 14, "taste": ["咸香", "鲜"], "type": "面食"},
  {"name": "香菇肉片干拌面", "price": 12, "taste": ["咸香", "鲜"], "type": "面食"},
  {"name": "爆肚面", "price": 12, "taste": ["咸香"], "type": "面食"},
  {"name": "辣子肉片面", "price": 12, "taste": ["香辣"], "type": "面食"},
  {"name": "番茄炒蛋面", "price": 12, "taste": ["酸甜"], "type": "面食"},
  {"name": "炸酱面", "price": 12, "taste": ["咸香"], "type": "面食"},
  {"name": "麻辣面", "price": 8, "taste": ["麻辣"], "type": "面食"},
  {"name": "麻酱面", "price": 8, "taste": ["咸香"], "type": "面食"},
  {"name": "卤鸡蛋", "price": 1.5, "taste": ["咸香"], "type": "小吃"},
  {"name": "卤豆干", "price": 1.5, "taste": ["咸香"], "type": "小吃"},
  {"name": "卤菜", "price": 1, "taste": ["咸香"], "type": "小吃"},
  {"name": "肉夹馍", "price": 7, "taste": ["咸香"], "type": "小吃"},
  {"name": "牛舌饼", "price": 4, "taste": ["咸香"], "type": "小吃"},
  {"name": "里脊夹馍", "price": 4, "taste": ["咸香"], "type": "小吃"},
  {"name": "纯瘦肉夹馍", "price": 9, "taste": ["咸香"], "type": "小吃"},
  {"name": "卤蛋", "price": 1.5, "taste": ["咸香"], "type": "小吃"},
  {"name": "黄金豆干", "price": 1.5, "taste": ["咸香"], "type": "小吃"},
  {"name": "馄饨（小份）", "price": 5, "taste": ["清淡", "鲜"], "type": "面食"},
  {"name": "馄饨（大份）", "price": 7, "taste": ["清淡", "鲜"], "type": "面食"},
  {"name": "米线", "price": 5, "taste": ["咸香", "鲜"], "type": "面食"},
  {"name": "酸辣粉", "price": 6, "taste": ["麻辣"], "type": "面食"},
  {"name": "飘香拌面", "price": 6, "taste": ["咸香"], "type": "面食"},
  {"name": "豆干", "price": 1, "taste": ["咸香"], "type": "小吃"},
  {"name": "特色土豆片夹馍", "price": 6, "taste": ["咸香", "微辣"], "type": "小吃"},
  {"name": "普通土豆片夹馍", "price": 5, "taste": ["咸香", "微辣"], "type": "小吃"},
  {"name": "优质土豆片夹馍", "price": 7, "taste": ["咸香", "微辣"], "type": "小吃"},
  {"name": "特优土豆片夹馍", "price": 8, "taste": ["咸香", "微辣"], "type": "小吃"},
  {"name": "豪华土豆片夹馍", "price": 9, "taste": ["咸香", "微辣"], "type": "小吃"},
  {"name": "全家福土豆片夹馍", "price": 11, "taste": ["咸香", "微辣"], "type": "小吃"},
  {"name": "土豆片拌饼", "price": 6, "taste": ["咸香", "微辣"], "type": "小吃"},
  {"name": "秘制花干夹馍", "price": 5, "taste": ["咸香"], "type": "小吃"},
  {"name": "孜然肉饼", "price": 4.5, "taste": ["咸香"], "type": "小吃"},
  {"name": "武汉热干面", "price": 6, "taste": ["咸香"], "type": "面食"},
  {"name": "麻酱干拌面", "price": 6, "taste": ["咸香"], "type": "面食"},
  {"name": "麻辣干拌面", "price": 6, "taste": ["麻辣"], "type": "面食"},
  {"name": "番茄干拌面", "price": 6, "taste": ["酸甜"], "type": "面食"},
  {"name": "剁椒干拌面", "price": 6, "taste": ["香辣"], "type": "面食"},
  {"name": "川香干拌面", "price": 6, "taste": ["麻辣", "香辣"], "type": "面食"}
],
    "沁园二餐厅": [
  {"name": "川味椒麻鸡块拌面", "price": 11, "taste": ["麻辣", "香辣"], "type": "面食"},
  {"name": "酸甜番茄肉酱面", "price": 10, "taste": ["酸甜"], "type": "面食"},
  {"name": "秘制麻酱鸡块面", "price": 11, "taste": ["咸香"], "type": "面食"},
  {"name": "爆辣火鸡面", "price": 9, "taste": ["麻辣", "香辣"], "type": "面食"},
  {"name": "麻辣小龙虾拌面", "price": 12, "taste": ["麻辣"], "type": "面食"},
  {"name": "蟹黄拌面", "price": 10, "taste": ["鲜", "咸香"], "type": "面食"},
  {"name": "咸蛋黄拌面", "price": 9, "taste": ["咸香"], "type": "面食"},
  {"name": "酱香肉酱面", "price": 10, "taste": ["咸香"], "type": "面食"},
  {"name": "番茄肉酱面", "price": 10, "taste": ["酸甜"], "type": "面食"},
  {"name": "酸辣鸡杂面", "price": 11, "taste": ["香辣", "微辣"], "type": "面食"},
  {"name": "中华私房骨汤面", "price": 11, "taste": ["清淡", "鲜"], "type": "面食"},
  {"name": "椒香酥肉汤面", "price": 11, "taste": ["咸香"], "type": "面食"},
  {"name": "热辣牛油块面", "price": 12, "taste": ["麻辣", "香辣"], "type": "面食"},
  {"name": "热辣素面", "price": 9, "taste": ["香辣", "清淡"], "type": "面食"},
  {"name": "养颜番茄肉面", "price": 11, "taste": ["酸甜"], "type": "面食"},
  {"name": "养颜番茄蔬菜面", "price": 9, "taste": ["酸甜", "清淡"], "type": "面食"},
  {"name": "香菇鸡汤面", "price": 11, "taste": ["鲜", "清淡"], "type": "面食"},
  {"name": "卤鸡蛋", "price": 1.5, "taste": ["咸香"], "type": "小吃"},
  {"name": "卤香肠", "price": 2, "taste": ["咸香"], "type": "小吃"},
  {"name": "卤花干", "price": 1.5, "taste": ["咸香"], "type": "小吃"},
  {"name": "小酥肉", "price": 4, "taste": ["咸香"], "type": "小吃"},
  {"name": "香辣爆肚面", "price": 13, "taste": ["香辣", "麻辣"], "type": "面食"},
  {"name": "招牌汇通面", "price": 11, "taste": ["咸香"], "type": "面食"},
  {"name": "剁椒面", "price": 10, "taste": ["香辣", "微辣"], "type": "面食"},
  {"name": "麻酱牛肚拌面", "price": 12, "taste": ["咸香", "麻辣"], "type": "面食"},
  {"name": "麻酱拌面", "price": 11, "taste": ["咸香"], "type": "面食"},
  {"name": "肉臊子干拌面", "price": 11, "taste": ["咸香"], "type": "面食"},
  {"name": "香辣肥牛面", "price": 13, "taste": ["香辣"], "type": "面食"},
  {"name": "金汤肥牛面", "price": 12, "taste": ["咸香", "鲜"], "type": "面食"},
  {"name": "特色三合一", "price": 12, "taste": ["咸香"], "type": "面食"},
  {"name": "过油肉拌面", "price": 12, "taste": ["咸香"], "type": "面食"},
  {"name": "番茄牛肉面", "price": 12, "taste": ["酸甜"], "type": "面食"},
  {"name": "特色四合一", "price": 13, "taste": ["咸香"], "type": "面食"},
  {"name": "辣子炒鸡拌面", "price": 12, "taste": ["香辣", "微辣"], "type": "面食"},
  {"name": "重庆小面", "price": 11, "taste": ["麻辣", "香辣"], "type": "面食"},
  {"name": "椒麻鸡拌面", "price": 12, "taste": ["麻辣"], "type": "面食"},
  {"name": "酸汤面", "price": 9, "taste": ["微辣"], "type": "面食"},
  {"name": "豆米什锦砂锅菜+米饭", "price": 11, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "豆米酥肉砂锅菜+米饭", "price": 12, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "豆米腊肉砂锅菜+米饭", "price": 14, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "豆米肥牛砂锅菜+米饭", "price": 14, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "豆米肉圆子砂锅菜+米饭", "price": 12, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "肉圆子砂锅米线", "price": 10, "taste": ["鲜"], "type": "面食"},
  {"name": "肉圆子砂锅土豆粉", "price": 10, "taste": ["鲜"], "type": "面食"},
  {"name": "肉圆子砂锅粉带", "price": 11, "taste": ["鲜"], "type": "面食"},
  {"name": "肉圆子砂锅方便面", "price": 11, "taste": ["鲜"], "type": "面食"},
  {"name": "肉圆子砂锅麻食", "price": 11, "taste": ["鲜"], "type": "面食"},
  {"name": "招牌拌面", "price": 11, "taste": ["咸香"], "type": "面食"},
  {"name": "肉沫炸酱面", "price": 11, "taste": ["咸香"], "type": "面食"},
  {"name": "麻辣鸡丝拌面", "price": 12, "taste": ["麻辣"], "type": "面食"},
  {"name": "小街炸酱面", "price": 12, "taste": ["咸香"], "type": "面食"},
  {"name": "孜然肉片拌面", "price": 11, "taste": ["咸香"], "type": "面食"},
  {"name": "小街鸡腿拌面", "price": 13, "taste": ["咸香"], "type": "面食"},
  {"name": "麻辣肉酱拌面", "price": 13, "taste": ["麻辣"], "type": "面食"},
  {"name": "孜然肉夹馍汤面", "price": 11, "taste": ["咸香"], "type": "面食"},
  {"name": "小街牛肉汤面", "price": 15, "taste": ["咸香", "鲜"], "type": "面食"},
  {"name": "红烧牛肉汤面", "price": 12, "taste": ["咸香"], "type": "面食"},
  {"name": "肉沫汤面", "price": 11, "taste": ["咸香"], "type": "面食"},
  {"name": "酸辣汤面", "price": 9, "taste": ["微辣"], "type": "面食"},
  {"name": "肉沫豆角拌面", "price": 11, "taste": ["咸香"], "type": "面食"},
  {"name": "火鸡拌面", "price": 10, "taste": ["香辣", "麻辣"], "type": "面食"},
  {"name": "油泼面", "price": 10, "taste": ["香辣", "咸香"], "type": "面食"},
  {"name": "异香拌面", "price": 9, "taste": ["咸香"], "type": "面食"},
  {"name": "麻酱拌面", "price": 9, "taste": ["咸香"], "type": "面食"},
  {"name": "牛肉汤", "price": 12, "taste": ["清淡", "鲜"], "type": "面食"},
  {"name": "牛杂汤", "price": 12, "taste": ["咸香", "鲜"], "type": "面食"},
  {"name": "牛肉丸子汤", "price": 12, "taste": ["鲜"], "type": "面食"},
  {"name": "潮汕肉卷汤+烧饼", "price": 10, "taste": ["鲜"], "type": "面食"},
  {"name": "牛肉泡馍", "price": 13, "taste": ["咸香"], "type": "面食"},
  {"name": "牛肉汤+烧饼", "price": 15, "taste": ["咸香"], "type": "面食"},
  {"name": "牛杂汤+烧饼", "price": 13, "taste": ["咸香"], "type": "面食"},
  {"name": "牛肉丸子汤+烧饼", "price": 13, "taste": ["鲜"], "type": "面食"},
  {"name": "手工烧饼", "price": 2, "taste": ["咸香"], "type": "小吃"},
  {"name": "潮汕肉卷汤", "price": 9, "taste": ["鲜"], "type": "面食"},
  {"name": "潮汕肉卷面", "price": 9, "taste": ["鲜"], "type": "面食"},
  {"name": "牛骨汤面", "price": 7, "taste": ["清淡", "鲜"], "type": "面食"},
  {"name": "手打牛肉丸", "price": 3, "taste": ["鲜"], "type": "小吃"},
  {"name": "熟牛肉", "price": 5, "taste": ["咸香"], "type": "小吃"}
],
    "沁园三餐厅": [
  {"name": "金泽芝士猪排咖喱饭", "price": 16.9, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "上野时蔬咖喱饭", "price": 9.9, "taste": ["清淡"], "type": "米饭套餐"},
  {"name": "休斯顿炸鸡腿", "price": 4.9, "taste": ["咸香"], "type": "小吃"},
  {"name": "奥兰多藤椒鸡翅根", "price": 3.9, "taste": ["麻辣", "香辣"], "type": "小吃"},
  {"name": "银座鸡排咖喱饭", "price": 13.9, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "博洛尼亚番茄牛肉意面", "price": 13.9, "taste": ["酸甜"], "type": "面食"},
  {"name": "西西里芝士黑胡椒牛肉意面", "price": 14.9, "taste": ["咸香", "微辣"], "type": "面食"},
  {"name": "深町天妇罗虾咖喱饭", "price": 16.9, "taste": ["鲜", "咸香"], "type": "米饭套餐"},
  {"name": "银座黄金牛排咖喱饭", "price": 21.9, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "釜山海鲜大虾咖喱饭", "price": 23.9, "taste": ["鲜"], "type": "米饭套餐"},
  {"name": "翡冷翠海鲜意大利面", "price": 23.9, "taste": ["鲜"], "type": "面食"},
  {"name": "釜山鸡块咖喱饭", "price": 14.9, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "奶油蘑菇鸡肉意面", "price": 13.9, "taste": ["咸香"], "type": "面食"},
  {"name": "黑椒牛肉意面", "price": 14.9, "taste": ["咸香", "微辣"], "type": "面食"},
  {"name": "麻辣鸡肉意面", "price": 13.9, "taste": ["麻辣"], "type": "面食"},
  {"name": "阿拉斯加三文鱼意面", "price": 16.9, "taste": ["鲜"], "type": "面食"},
  {"name": "安徽板面", "price": 9, "taste": ["麻辣", "咸香"], "type": "面食"},
  {"name": "满料牛肉拌饭", "price": 13, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "满料鸡肉拌饭", "price": 12, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "满料鸡蛋拌饭", "price": 11, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "锅包肉", "price": 7.9, "taste": ["酸甜"], "type": "自选菜"},
  {"name": "溜肉段", "price": 8.9, "taste": ["咸香"], "type": "自选菜"},
  {"name": "红烧肉", "price": 9.9, "taste": ["咸香"], "type": "自选菜"},
  {"name": "鱼香肉丝", "price": 7.9, "taste": ["酸甜", "微辣"], "type": "自选菜"},
  {"name": "宫保鸡丁", "price": 7.9, "taste": ["香辣", "酸甜"], "type": "自选菜"},
  {"name": "地三鲜", "price": 6.9, "taste": ["咸香"], "type": "自选菜"},
  {"name": "酸菜鱼", "price": 9.9, "taste": ["麻辣", "鲜"], "type": "自选菜"},
  {"name": "水煮肉片", "price": 9.9, "taste": ["麻辣"], "type": "自选菜"},
  {"name": "麻婆豆腐", "price": 5.9, "taste": ["麻辣"], "type": "自选菜"},
  {"name": "西红柿炒鸡蛋", "price": 5.9, "taste": ["酸甜", "清淡"], "type": "自选菜"},
  {"name": "千页豆腐煮馍", "price": 9, "taste": ["咸香"], "type": "面食"},
  {"name": "玉米煮馍", "price": 10, "taste": ["咸香"], "type": "面食"},
  {"name": "火腿煮馍", "price": 10, "taste": ["咸香"], "type": "面食"},
  {"name": "鱼豆腐煮馍", "price": 10, "taste": ["鲜", "咸香"], "type": "面食"},
  {"name": "骨汤肉丸煮馍", "price": 10, "taste": ["鲜"], "type": "面食"},
  {"name": "招牌牛肉煮馍", "price": 13, "taste": ["咸香"], "type": "面食"},
  {"name": "手工大馄饨", "price": 13, "taste": ["清淡", "鲜"], "type": "面食"},
  {"name": "鲜肉馄饨", "price": 10, "taste": ["鲜", "清淡"], "type": "面食"},
  {"name": "荠菜馄饨", "price": 10, "taste": ["清淡", "鲜"], "type": "面食"},
  {"name": "泰式猪肉打抛饭", "price": 13.8, "taste": ["香辣", "微辣"], "type": "米饭套餐"},
  {"name": "泰式鸡肉打抛饭", "price": 12.8, "taste": ["香辣", "微辣"], "type": "米饭套餐"},
  {"name": "泰式牛肉打抛饭", "price": 14.8, "taste": ["香辣", "微辣"], "type": "米饭套餐"},
  {"name": "泰式海鲜打抛饭", "price": 16.8, "taste": ["香辣", "鲜"], "type": "米饭套餐"},
  {"name": "经典红烧肉盖浇饭", "price": 12, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "经典鱼香肉丝盖浇饭", "price": 11, "taste": ["酸甜", "微辣"], "type": "米饭套餐"},
  {"name": "经典宫保鸡丁盖浇饭", "price": 11, "taste": ["香辣", "酸甜"], "type": "米饭套餐"},
  {"name": "经典番茄炒蛋盖浇饭", "price": 9, "taste": ["酸甜"], "type": "米饭套餐"},
  {"name": "超级猪脚饭", "price": 15, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "纯瘦猪脚饭", "price": 17, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "潮汕卤鹅饭", "price": 13, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "广式烧鸭饭", "price": 13, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "蜜汁叉烧饭", "price": 13, "taste": ["酸甜", "咸香"], "type": "米饭套餐"},
  {"name": "广式双拼饭", "price": 15, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "重庆小面", "price": 8, "taste": ["麻辣"], "type": "面食"},
  {"name": "杂酱面", "price": 9, "taste": ["咸香"], "type": "面食"},
  {"name": "牛肉面", "price": 12, "taste": ["咸香"], "type": "面食"},
  {"name": "肥肠面", "price": 12, "taste": ["咸香"], "type": "面食"},
  {"name": "三鲜米线", "price": 9, "taste": ["清淡", "鲜"], "type": "面食"},
  {"name": "麻辣鸡柳米线", "price": 11, "taste": ["麻辣"], "type": "面食"},
  {"name": "酸辣酥肉米线", "price": 12.5, "taste": ["麻辣"], "type": "面食"},
  {"name": "蒜香花甲米线", "price": 12, "taste": ["鲜", "咸香"], "type": "面食"},
  {"name": "藤椒巴沙鱼米线", "price": 13, "taste": ["麻辣", "鲜"], "type": "面食"},
  {"name": "红烧牛肉米线", "price": 12, "taste": ["咸香"], "type": "面食"},
  {"name": "炸鸡汉堡套餐", "price": 10.9, "taste": ["咸香"], "type": "小吃"},
  {"name": "香辣鸡腿堡套餐", "price": 12.9, "taste": ["香辣"], "type": "小吃"},
  {"name": "麦辣鸡翅套餐", "price": 14.9, "taste": ["香辣"], "type": "小吃"},
  {"name": "原味鸡块套餐", "price": 13.9, "taste": ["咸香"], "type": "小吃"},
  {"name": "裤带面", "price": 11, "taste": ["咸香"], "type": "面食"},
  {"name": "油泼面", "price": 11, "taste": ["香辣", "咸香"], "type": "面食"},
  {"name": "biangbiang面", "price": 12, "taste": ["咸香", "香辣"], "type": "面食"},
  {"name": "臊子面", "price": 11, "taste": ["麻辣", "咸香"], "type": "面食"},
  {"name": "三合一拌面", "price": 12, "taste": ["咸香"], "type": "面食"},
  {"name": "肉夹馍", "price": 9, "taste": ["咸香"], "type": "小吃"},
  {"name": "凉皮", "price": 7, "taste": ["麻辣", "麻辣"], "type": "小吃"},
  {"name": "咖喱鸡拌饭", "price": 12, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "口水鸡", "price": 13.9, "taste": ["麻辣", "香辣"], "type": "自选菜"},
  {"name": "藤椒鸡", "price": 13.9, "taste": ["麻辣"], "type": "自选菜"},
  {"name": "夫妻肺片", "price": 15.9, "taste": ["麻辣", "香辣"], "type": "自选菜"},
  {"name": "石锅豆花鱼", "price": 15, "taste": ["麻辣", "鲜"], "type": "自选菜"},
  {"name": "石锅小酥肉", "price": 13.9, "taste": ["咸香"], "type": "自选菜"},
  {"name": "石锅烤肉", "price": 14, "taste": ["咸香"], "type": "自选菜"},
  {"name": "肉末豆腐", "price": 11.9, "taste": ["咸香"], "type": "自选菜"},
  {"name": "肉末鸡蛋", "price": 12, "taste": ["咸香"], "type": "自选菜"},
  {"name": "石锅片片鸡", "price": 14, "taste": ["咸香", "微辣"], "type": "自选菜"},
  {"name": "五花肉酸菜饭", "price": 12.8, "taste": ["咸香", "麻辣"], "type": "米饭套餐"},
  {"name": "五花肉圆葱饭", "price": 12.8, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "五花肉白菜饭", "price": 12.8, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "五花肉金针菇饭", "price": 12.8, "taste": ["咸香", "鲜"], "type": "米饭套餐"},
  {"name": "炙烤鸡腿饭", "price": 12.8, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "双拼五花肉饭", "price": 12.8, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "炙烤梅肉饭", "price": 12.8, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "T骨猪排饭", "price": 13.8, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "炙烤肉卷饭", "price": 13.8, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "招牌炙烤五花肉饭", "price": 13.8, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "鸡腿饭", "price": 10, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "鸭腿饭", "price": 10, "taste": ["咸香"], "type": "米饭套餐"},
  {"name": "肘子夹馍", "price": 8, "taste": ["咸香"], "type": "小吃"},
  {"name": "猪肉大葱水饺", "price": 9, "taste": ["咸香"], "type": "面食"},
  {"name": "韭菜猪肉水饺", "price": 9, "taste": ["咸香"], "type": "面食"},
  {"name": "白菜猪肉水饺", "price": 9, "taste": ["清淡"], "type": "面食"},
  {"name": "芹菜猪肉水饺", "price": 9, "taste": ["咸香"], "type": "面食"},
  {"name": "萝卜猪肉水饺", "price": 9, "taste": ["咸香"], "type": "面食"},
  {"name": "韭菜鸡蛋水饺", "price": 9, "taste": ["清淡"], "type": "面食"},
  {"name": "莲菜猪肉水饺", "price": 9, "taste": ["咸香"], "type": "面食"},
  {"name": "玉米猪肉水饺", "price": 9, "taste": ["咸香"], "type": "面食"},
  {"name": "香菇猪肉水饺", "price": 9, "taste": ["鲜", "咸香"], "type": "面食"},
  {"name": "牛肉水饺", "price": 12, "taste": ["咸香"], "type": "面食"},
  {"name": "陕北羊肉水饺", "price": 12, "taste": ["咸香"], "type": "面食"},
  {"name": "虾仁猪肉水饺", "price": 12, "taste": ["鲜"], "type": "面食"},
  {"name": "东北酸菜水饺", "price": 9, "taste": ["麻辣", "咸香"], "type": "面食"},
  {"name": "荠菜猪肉水饺", "price": 9, "taste": ["清淡", "鲜"], "type": "面食"},
  {"name": "西红柿鸡蛋水饺", "price": 9, "taste": ["酸甜"], "type": "面食"},
  {"name": "西兰花鸡蛋水饺", "price": 9, "taste": ["清淡"], "type": "面食"},
  {"name": "茴香猪肉水饺", "price": 9, "taste": ["咸香"], "type": "面食"},
  {"name": "老麻抄手", "price": 8, "taste": ["麻辣"], "type": "面食"},
  {"name": "煎饺", "price": 9, "taste": ["咸香"], "type": "面食"},
  {"name": "东北黏糊拌粉", "price": 14, "taste": ["咸香", "微辣"], "type": "面食"},
  {"name": "意大利素面", "price": 9, "taste": ["清淡"], "type": "面食"},
  {"name": "意大利培根面", "price": 11, "taste": ["咸香"], "type": "面食"},
  {"name": "意大利火腿面", "price": 11, "taste": ["咸香"], "type": "面食"},
  {"name": "意大利牛肉面", "price": 14, "taste": ["咸香"], "type": "面食"},
  {"name": "意大利虾滑面", "price": 14, "taste": ["鲜"], "type": "面食"},
  {"name": "三养火鸡面", "price": 9, "taste": ["麻辣", "香辣"], "type": "面食"},
  {"name": "紫菜蛋花汤", "price": 5, "taste": ["清淡", "鲜"], "type": "小吃"},
  {"name": "酸辣汤", "price": 6, "taste": ["麻辣"], "type": "小吃"},
  {"name": "肉丸大烩菜", "price": 13, "taste": ["咸香"], "type": "自选菜"}
]  ,
    "馨园餐厅": [
        {"name": "自选快餐", "price": 12, "taste": ["清淡", "咸香"], "type": "自选菜"},
        {"name": "砂锅土豆粉", "price": 11, "taste": ["麻辣", "清汤"], "type": "面食"},
        {"name": "奥尔良鸡腿饭", "price": 13, "taste": ["咸香", "甜"], "type": "米饭套餐"},
        {"name": "鸡蛋灌饼", "price": 6, "taste": ["咸香"], "type": "小吃"},
        {"name": "小米粥+菜包", "price": 4, "taste": ["清淡"], "type": "早餐"},
        {"name": "麻辣香锅", "price": 17, "taste": ["麻辣"], "type": "自选菜"}
    ]
}

# 口味全集
all_taste = ["清淡", "咸香", "微辣", "麻辣", "香辣", "酸辣", "酸甜", "酸甜辣", "鲜", "甜"]

# ---------------------- 状态初始化 ----------------------
if "selected_canteen" not in st.session_state:
    st.session_state.selected_canteen = None
if "result_list" not in st.session_state:
    st.session_state.result_list = []

# ---------------------- 首页：餐厅选择界面 ----------------------
if st.session_state.selected_canteen is None:
    st.markdown("""
    <div style="text-align:center;">
        <h1>🍽️ 今天吃什么？陕科大干饭决策助手</h1>
        <p style="font-size:18px;color:#666;">选择食堂，开始帮你决定吃啥！</p>
    </div>
    """, unsafe_allow_html=True)
    st.divider()

    col1, col2 = st.columns(2)
    with col1:
        if st.button("🏫 沁园一餐厅", use_container_width=True):
            st.session_state.selected_canteen = "沁园一餐厅"
            st.rerun()
        if st.button("🏫 沁园二餐厅", use_container_width=True):
            st.session_state.selected_canteen = "沁园二餐厅"
            st.rerun()
    with col2:
        if st.button("🏫 沁园三餐厅", use_container_width=True):
            st.session_state.selected_canteen = "沁园三餐厅"
            st.rerun()
        if st.button("🏫 馨园餐厅", use_container_width=True):
            st.session_state.selected_canteen = "馨园餐厅"
            st.rerun()

# ---------------------- 选好餐厅之后：筛选推荐页面 ----------------------
else:
    canteen = st.session_state.selected_canteen
    st.markdown(f"### 📍 当前食堂：{canteen}")
    if st.button("← 返回食堂选择"):
        st.session_state.selected_canteen = None
        st.session_state.result_list = []
        st.rerun()
    st.divider()

    # 筛选条件
    budget = st.slider("💰 单人预算（元）", min_value=5, max_value=20, value=12, step=1)
    taste_choose = st.multiselect("🌶️ 偏好口味", options=all_taste, default=[])
    people_num = st.number_input("👥 用餐人数", min_value=1, max_value=10, value=1)

    # 筛选菜品
    all_food = food_data[canteen]
    def filter_food():
        res = []
        for f in all_food:
            if f["price"] <= budget:
                if len(taste_choose) == 0 or any(t in f["taste"] for t in taste_choose):
                    res.append(f)
        return res

    # 推荐按钮
    if st.button("✨ 给我推荐！", use_container_width=True):
        candidate = filter_food()
        if len(candidate) == 0:
            st.warning("😥 没有符合条件的菜品，试试调高预算或者换口味！")
            st.session_state.result_list = []
        else:
            pick_num = min(3, len(candidate))
            st.session_state.result_list = random.sample(candidate, pick_num)

    st.divider()
    st.subheader("🎯 推荐结果")
    if st.session_state.result_list:
        for item in st.session_state.result_list:
            st.markdown(f"""
            <div style="background:#f0f8ff;padding:12px;border-radius:10px;margin:8px 0;">
                <h4>{item['name']}</h4>
                <p>价格：{item['price']}元｜口味：{','.join(item['taste'])}｜品类：{item['type']}</p>
            </div>
            """, unsafe_allow_html=True)
    else:
        st.info("点击【给我推荐】获取菜品")
