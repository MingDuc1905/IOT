# HƯỚNG DẪN VẬN HÀNH & NẠP FIRMWARE ESP8266 (WATER PRESSURE NODE)

Tài liệu hướng dẫn cấu hình, nạp firmware, thiết lập kênh ThingSpeak và hiệu chuẩn cảm biến thuộc đồ án: **Hệ Thống IoT Giám Sát Áp Suất Đường Ống Cấp Nước Và Cảnh Báo Bất Thường**.

---

## 1. Yêu Cầu Môi Trường (Arduino IDE)
1. Cài đặt **Arduino IDE** (phiên bản 2.x hoặc 1.8.x).
2. Cài đặt gói hỗ trợ vi điều khiển **ESP8266**:
   - Vào `File` $\to$ `Preferences`.
   - Tại ô **Additional Boards Manager URLs**, dán đường dẫn:  
     `http://arduino.esp8266.com/stable/package_esp8266com_index.json`
   - Vào `Tools` $\to$ `Board` $\to$ `Boards Manager...`, tìm từ khóa `esp8266` và bấm **Install**.
3. Cài đặt Driver chip nạp **CH340** (nếu máy tính chưa nhận cổng COM khi cắm cáp USB Type-C).

---

## 2. Cấu Hình Nạp Trong Arduino IDE
- **Board:** `NodeMCU 1.0 (ESP-12E Module)`
- **Upload Speed:** `115200`
- **CPU Frequency:** `80 MHz` (hoặc `160 MHz`)
- **Flash Size:** `4MB (FS:2MB OTA:~1019KB)`
- **Port:** Chọn đúng cổng `COM` tương ứng của kit NodeMCU (kiểm tra trong Device Manager).

---

## 3. Sơ Đồ Nối Dây Phần Cứng Thực Tế (Module HX710B 24-bit)

Module HX710B đã hàn sẵn cảm biến MPS20N0040D-S, giao tiếp số qua 2 chân:
```text
  [Module HX710B + MPS20N0040D]           [Kit NodeMCU ESP8266]
  -----------------------------           ---------------------
  VCC / VDD                       ------> 3V3 (3.3V DC)
  GND                             ------> GND (G)
  DOUT (Data Out)                 ------> D2 (GPIO4)
  SCK  (Serial Clock)             ------> D1 (GPIO5)
```
*Lưu ý:* Tuyệt đối không cắm vào chân Analog A0 vì tín hiệu vi sai của cầu trở đã được HX710B khuếch đại (Gain 128) và chuyển đổi số 24-bit trước khi truyền sang ESP8266.

---

## 4. Chế Độ Thử Nghiệm: Cờ `SIMULATE_SENSOR`

Trong file `water_pressure_node.ino`:
```cpp
#define SIMULATE_SENSOR 1  // 1 = Bật giả lập trong firmware | 0 = Đọc phần cứng thật
```

### Khi nào dùng `SIMULATE_SENSOR = 1`?
- **Khi chưa có module phần cứng HX710B trong tay:** Bạn có thể nạp ngay vào kit NodeMCU có sẵn hôm nay.
- Firmware sẽ tự sinh dữ liệu theo 5 kịch bản thủy lực chuẩn hóa, kiểm chứng toàn bộ: Wi-Fi, Web Server, bộ lọc EMA, đạo hàm $dP/dt$, phát hiện bục vỡ ống và LED cảnh báo.
- **Dấu hiệu nhận biết:** Serial in banner cảnh báo mỗi 10 giây, Web Server hiện dải băng màu cam, đèn LED nháy đôi mỗi 2 giây.

### Chuẩn bị Demo & Bảo Vệ Đồ Án (QUAN TRỌNG):
- Khi module HX710B về và cắm vào mạch thật, **BẮT BUỘC** sửa dòng định nghĩa thành:
  ```cpp
  #define SIMULATE_SENSOR 0
  ```
  Sau đó nạp lại vào ESP8266 để hệ thống đọc giá trị đo thực tế từ cảm biến!

---

## 5. Kiểm Thử Khi Chưa Có Module HX710B

Đặt `#define SIMULATE_SENSOR 1` rồi nạp vào NodeMCU. Firmware sẽ tự sinh số liệu theo 5 kịch bản thủy lực, chạy qua **đúng** đường lọc EMA → đạo hàm `dP/dt` → máy trạng thái như dữ liệu thật.

Cách này kiểm chứng được: Wi-Fi AP, Web Server, lọc EMA, tính `dP/dt`, máy trạng thái 4 trạng thái, đèn LED, lưu/đọc EEPROM, uplink ThingSpeak.

**Không kiểm được:** hàm `hx710bRead()` đọc 25 xung — phần này chỉ xác nhận được khi cắm module HX710B thật.

> **Ghi chú:** đã cân nhắc mô phỏng trên Wokwi nhưng **không khả thi**. Trang
> https://docs.wokwi.com/getting-started/supported-hardware liệt kê các vi điều khiển
> được hỗ trợ gồm AVR, ESP32 và biến thể, STM32, RP2040/RP2350 — **không có ESP8266**.
> Wokwi có sẵn linh kiện `wokwi-hx711` nhưng không có board ESP8266 nào để ghép vào.

---

## 6. Hướng Dẫn Thiết Lập Kênh ThingSpeak (Chương 7 Đề Cương IoT)

Đề cương môn học Internet Vạn Vật yêu cầu lưu trữ và trực quan hóa dữ liệu trên máy chủ đám mây ThingSpeak.

### Các bước thiết lập:
1. Đăng ký tài khoản miễn phí tại: https://thingspeak.com
2. Tạo kênh mới (**New Channel**) với cấu hình 4 trường (Fields):
   - **Channel Name:** `HydroWatch - IoT Water Pressure`
   - **Field 1:** `Pressure (Bar)` — Áp suất đường ống
   - **Field 2:** `dP/dt (Bar/s)` — Tốc độ biến thiên áp suất
   - **Field 3:** `State Code` — Mã trạng thái (0: NORMAL, 1: HIGH, 2: LOW, 3: RAPID_DROP, 4: FAULT)
   - **Field 4:** `Raw Count 24-bit` — Giá trị số thô từ HX710B
3. Ghi nhận Channel ID: `[[ĐIỀN: Channel ID ]]`
4. Vào tab **API Keys**, sao chép chuỗi **Write API Key**.
5. Dán vào biến `THINGSPEAK_API_KEY` ở đầu file [water_pressure_node.ino](file:///d:/IOT/đồ án/firmware/water_pressure_node/water_pressure_node.ino):
   ```cpp
   const char* STA_SSID = "Tên_WiFi_Nhà_Bạn";
   const char* STA_PASS = "Mật_Khẩu_WiFi";
   const char* THINGSPEAK_API_KEY = "DÁN_KEY_VÀO_ĐÂY";
   ```
6. Khi kết nối Wi-Fi thành công, ESP8266 sẽ tự động gửi dữ liệu lên ThingSpeak mỗi 15 giây/lần.

---

## 7. Quy Trình Hiệu Chuẩn Cột Nước 2 Điểm & Lưu EEPROM

### Nguyên lý:
Áp suất cột nước thẳng đứng: $P = \rho \cdot g \cdot h = 1000 \cdot 9.81 \cdot \frac{h(\text{cm})}{100} \text{ (Pa)} = 0.0981 \cdot \frac{h(\text{cm})}{100} \text{ (Bar)}$.

| Chiều cao cột nước $h$ | Áp suất tương ứng (Bar) | Ghi chú |
| :---: | :---: | :--- |
| **50 cm** | $0.0491\text{ Bar}$ | Cột nước tối thiểu |
| **80 cm** | $0.0785\text{ Bar}$ | Mức chuẩn khuyên dùng trong phòng thí nghiệm |
| **100 cm (1 mét)** | $0.0981\text{ Bar}$ | Dễ đo bằng thước dây |
| **150 cm (1.5 mét)** | $0.1472\text{ Bar}$ | Độ chính xác cao nhất |

### Các bước thực hiện (qua cổng USB, KHÔNG cần join Wi-Fi AP của board):

Firmware hỗ trợ nhận lệnh hiệu chuẩn trực tiếp qua Serial (USB), không bắt buộc máy tính phải kết
nối vào mạng `ESP8266_WATER_MONITOR` do board phát ra. Mở Serial Monitor (hoặc công cụ đọc/ghi cổng
COM bất kỳ) ở baud `115200`, gõ lệnh rồi Enter:

1. **Bước 1 — Hiệu chuẩn điểm 0 (Zero Tare), chai/ống đo phải đang HOÀN TOÀN RỖNG:**
   ```text
   TARE
   ```
   Firmware lấy trung bình 30 mẫu và lưu vào biến `zero_offset_count` (chỉ lưu RAM, mất khi
   firmware khởi động lại — nếu cần phục hồi nhanh một mốc zero đã biết trước, dùng lệnh
   `SETZERO <giá_trị>` thay vì phải xả/tare lại từ đầu).
2. **Bước 2 — Hiệu chuẩn điểm Span bằng cột nước đã biết trước chiều cao:**
   Đổ nước đến đúng chiều cao $h$ (cm) đã đo bằng thước, rồi gõ:
   ```text
   SPAN <h_cm>
   ```
   Ví dụ với mô hình demo nhỏ (chai nước, cao tối đa đo được ~15cm): `SPAN 15`.
   Firmware tự tính:
   $$\text{COUNTS\_PER\_BAR} = \frac{\text{span\_count} - \text{zero\_offset\_count}}{0.0981 \times (h\_cm / 100)}$$
   và **ghi vĩnh viễn vào EEPROM** (không mất khi mất điện/khởi động lại board).
3. **Quy ước dấu (đã xác nhận bằng đo thực nghiệm):** raw count từ HX710B **tăng** khi áp suất
   tăng — không cần đảo dấu trong công thức. (Một lần thử trước đó từng nghi ngờ chiều dấu bị
   ngược dựa trên dữ liệu đo khi ống còn bọt khí/chưa tare sạch; sau khi tare đúng lúc rỗng hoàn
   toàn và đo lại sạch, kết luận chiều dấu gốc là đúng, không cần đảo.)
4. **API web (`/api/calibrate/zero`, `/api/calibrate/span`, `/api/calibrate`) vẫn còn, dùng được
   khi máy tính đã join Wi-Fi AP của board** — cách Serial ở trên chỉ là lựa chọn thay thế tiện hơn
   khi không muốn đổi mạng Wi-Fi.

### Số liệu hiệu chuẩn thực nghiệm đã đo được (mô hình demo, cột nước tối đa ~15cm):
| Thông số | Giá trị đo thật |
| :--- | :--- |
| `zero_offset_count` (chai rỗng) | `-1174691` |
| `span_count` (đổ đến 15cm) | `-917171` |
| `p_span_bar` (lý thuyết, $h=15cm$) | `0.0147 Bar` |
| `COUNTS_PER_BAR` tính ra | `17500510.0` |
| Trạng thái đã kiểm chứng chuyển đúng | `NORMAL` → `HIGH_PRESSURE` (đầy 15cm) → `LOW_PRESSURE` (xả chậm) → `RAPID_DROP` (xả nhanh, ví dụ đo được `dP/dt ≈ -0.009 Bar/s`) |

> **⚠️ Giới hạn đã ghi nhận:** ở mức áp suất cực nhỏ này (~0.015 Bar), khi mực nước gần cạn, nhiễu
> trôi (drift) của `Count` thô có thể lên tới ~345.000 counts — xấp xỉ bằng cả dải hiệu chuẩn
> (~294.000 counts cho 15cm). Đây là giới hạn vật lý thật của cảm biến giá rẻ HX710B+MPS20N0040D
> ở dải đo quá nhỏ, không phải lỗi thuật toán. Giá trị Bar tuyệt đối ở dải này chỉ mang tính minh
> họa chiều hướng thay đổi trạng thái, chưa đạt độ chính xác đo lường chuẩn — xem thêm chi tiết tại
> [`đồ án/hardware/HUONG_DAN_LAP_RAP.md`](../hardware/HUONG_DAN_LAP_RAP.md).

### Ngưỡng cảnh báo đã thu nhỏ theo quy mô mô hình demo (trong `water_pressure_node.ino`):
| Ngưỡng | Giá trị gốc (dải sinh hoạt thật) | Giá trị đã chỉnh (mô hình demo, max 15cm) |
| :--- | :---: | :---: |
| `P_MIN_THRESH` | `0.05 Bar` | `0.003 Bar` |
| `P_MAX_THRESH` | `0.35 Bar` | `0.010 Bar` |
| `DROP_THRESH` | `-0.08 Bar/s` | `-0.003 Bar/s` |

### Kiểm tra thông số hiện tại (qua web API, cần join Wi-Fi AP):
```bash
curl http://192.168.4.1/api/calibrate
```
