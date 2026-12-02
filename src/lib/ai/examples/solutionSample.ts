export const SOLUTION_SAMPLE = {
  problem:
    "Dọc hai bờ sông Hồng là gần 30 di tích lịch sử - văn hóa và hàng chục làng nghề truyền thống. Để đánh thức du lịch sông Hồng, thủ đô Hà Nội đã ra mắt nhiều tour du thuyền trên sông.\n" +
    "- Tour “Chào Đón Ánh Dương” du thuyền xuôi dòng 25km, ngược dòng 15km hết 2 giờ 45 phút.\n" +
    "- Tour “Vệt Nắng Hoàng Hôn” du thuyền xuôi dòng 30km, ngược dòng 20km hết 3 giờ 30 phút.\n" +
    "Tính vận tốc riêng của du thuyền và vận tốc dòng nước chảy (biết vận tốc riêng của du thuyền và vận tốc dòng nước chảy không đổi).",
  solution:
    "1. Đổi đơn vị và đặt ẩn\n" +
    "Đổi thời gian:\n" +
    "$2\\text{ giờ } 45\\text{ phút} = 2 + \\frac{45}{60} = 2,75\\text{ (giờ)} = \\frac{11}{4}\\text{ (giờ)}$\n" +
    "$3\\text{ giờ } 30\\text{ phút} = 3 + \\frac{30}{60} = 3,5\\text{ (giờ)} = \\frac{7}{2}\\text{ (giờ)}$\n" +
    "Gọi vận tốc riêng của du thuyền là $x\\text{ (km/h)}$ và vận tốc dòng nước là $y\\text{ (km/h)}$ (điều kiện: $x > y > 0$).\n" +
    "Vận tốc du thuyền khi xuôi dòng là: $x + y\\text{ (km/h)}$.\n" +
    "Vận tốc du thuyền khi ngược dòng là: $x - y\\text{ (km/h)}$.\n" +
    "2. Lập hệ phương trình\n" +
    "Tour “Chào Đón Ánh Dương” đi xuôi dòng $25\\text{ km}$ và ngược dòng $15\\text{ km}$ hết $\\frac{11}{4}\\text{ giờ}$:\n" +
    "$$\\frac{25}{x + y} + \\frac{15}{x - y} = \\frac{11}{4} \\quad (1)$$\n" +
    "Tour “Vệt Nắng Hoàng Hôn” đi xuôi dòng $30\\text{ km}$ và ngược dòng $20\\text{ km}$ hết $\\frac{7}{2}\\text{ giờ}$:\n" +
    "$$\\frac{30}{x + y} + \\frac{20}{x - y} = \\frac{7}{2} \\quad (2)$$\n" +
    "3. Giải hệ phương trình\n" +
    "Đặt $u = \\frac{1}{x + y}$ và $v = \\frac{1}{x - y}$ ($u, v > 0$). Hệ phương trình trở thành:\n" +
    "$$\\begin{cases} 25u + 15v = \\frac{11}{4} \\\\ 30u + 20v = \\frac{7}{2} \\end{cases}$$\n" +
    "Nhân hai vế của phương trình thứ nhất với $6$, phương trình thứ hai với $5$:\n" +
    "$$\\begin{cases} 150u + 90v = \\frac{33}{2} \\\\ 150u + 100v = \\frac{35}{2} \\end{cases}$$\n" +
    "Trừ từng vế phương trình dưới cho phương trình trên:\n" +
    "$$10v = \\frac{35}{2} - \\frac{33}{2} = 1 \\implies v = \\frac{1}{10}$$\n" +
    "Thay $v = \\frac{1}{10}$ vào phương trình $30u + 20v = \\frac{7}{2}$:\n" +
    "$$30u + 20 \\cdot \\frac{1}{10} = \\frac{7}{2} \\implies 30u + 2 = \\frac{7}{2} \\implies 30u = \\frac{3}{2} \\implies u = \\frac{1}{20}$$\n" +
    "Trở lại biến ban đầu:\n" +
    "$$\\begin{cases} \\frac{1}{x + y} = \\frac{1}{20} \\\\ \\frac{1}{x - y} = \\frac{1}{10} \\end{cases} \\implies \\begin{cases} x + y = 20 \\\\ x - y = 10 \\end{cases}$$\n" +
    "Cộng và trừ hai phương trình trên:\n" +
    "$$2x = 30 \\implies x = 15\\text{ (thỏa mãn)}$$\n" +
    "$$y = 20 - 15 = 5\\text{ (thỏa mãn)}$$\n" +
    "4. Kết luận\n" +
    "Vận tốc riêng của du thuyền: $15\\text{ km/h}$.\n" +
    "Vận tốc dòng nước chảy: $5\\text{ km/h}$.",
  expectedAnswer: "x = 15; y = 5",
} as const;
