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
    "沁园一餐厅": [
        {"name": "番茄鸡蛋面", "price": 10, "taste": ["酸甜", "清淡"], "type": "面食"},
        {"name": "黄焖鸡米饭", "price": 14, "taste": ["咸香", "微辣"], "type": "米饭套餐"},
        {"name": "杂粮煎饼", "price": 7, "taste": ["咸香"], "type": "小吃"},
        {"name": "馄饨", "price": 9, "taste": ["清淡", "鲜"], "type": "面食"},
        {"name": "香锅", "price": 16, "taste": ["麻辣", "香辣"], "type": "自选菜"},
        {"name": "土豆丝盖饭", "price": 8, "taste": ["咸香"], "type": "米饭套餐"}
    ],
    "沁园二餐厅": [
        {"name": "麻辣烫", "price": 13, "taste": ["麻辣", "清汤"], "type": "自选菜"},
        {"name": "炸鸡饭", "price": 12, "taste": ["咸香", "香酥"], "type": "米饭套餐"},
        {"name": "牛肉拉面", "price": 11, "taste": ["清淡", "鲜"], "type": "面食"},
        {"name": "包子粥套餐", "price": 6, "taste": ["清淡"], "type": "早餐"},
        {"name": "酸辣粉", "price": 10, "taste": ["酸辣"], "type": "面食"},
        {"name": "烤肉拌饭", "price": 13, "taste": ["咸香", "微辣"], "type": "米饭套餐"}
    ],
    "沁园三餐厅": [
        {"name": "螺蛳粉", "price": 12, "taste": ["酸辣"], "type": "面食"},
        {"name": "烤盘饭", "price": 14, "taste": ["香辣", "咸香"], "type": "米饭套餐"},
        {"name": "豆浆油条", "price": 5, "taste": ["清淡"], "type": "早餐"},
        {"name": "炒河粉", "price": 9, "taste": ["咸香", "微辣"], "type": "面食"},
        {"name": "鱼香肉丝盖饭", "price": 11, "taste": ["酸甜辣"], "type": "米饭套餐"},
        {"name": "蒸饺", "price": 8, "taste": ["清淡", "鲜"], "type": "小吃"}
    ],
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
