# Dynamic QR Attendance

*Dynamic QR Attendance* is a high-security, full-stack attendance management solution designed to eliminate "proxy attendance" (cheating) in educational and corporate environments. By utilizing **Real-Time WebSockets** and **Time-Boxed QR Rotation**, it ensures that only individuals physically present can verify their attendance.

---

## 🌟 Core Features

### 🛡️ Anti-Cheating Technology
* **Dynamic QR Rotation:** QR codes regenerate every 20 seconds (configurable), making screenshots or photos shared via messaging apps useless.
* **Dual-Token Validation:** Implements a **10-second grace period** buffer. If a student's internet is slow, the server still accepts the "just-expired" token, ensuring 100% reliability in low-bandwidth zones.

### 📊 Administrative Tools
* **Live Check-in Feed:** Real-time visual and audio notifications as students mark their attendance.
* **Automated Analytics:** Instant calculation of attendance percentages and lecture counts.
* **PDF Export:** Generate professional, formatted attendance reports for any specific session or the entire semester.

### 🎓 Student Experience
* **Personal Dashboard:** Students can track their own attendance history and progress rings.
* **Zero-App Install:** Works directly via mobile browser; no app download required.

---

## 🛠️ Technical Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | HTML5, CSS3 (Inter UI), JavaScript ES6+ |
| **Backend** | Node.js, Express.js |
| **Real-time** | Socket.io (WebSockets) |
| **Database** | MongoDB (Mongoose ODM) |
| **Reporting** | jsPDF & AutoTable |

---

## 📐 How It Works (System Logic)



1.  **Initialization:** The teacher starts a session. The server immediately generates `Token_A`.
2.  **Broadcast:** The server sends `Token_A` to the teacher's dashboard via WebSockets.
3.  **Rotation:** After 20s, the server generates `Token_B`. 
    * `Token_B` becomes the **Primary**.
    * `Token_A` moves to the **Buffer** (valid for 10 more seconds).
4.  **Validation:** When a student submits a scan, the server checks if the submitted token matches Primary OR Buffer.
5.  **Logging:** On success, the student's MongoDB document is updated with the `sessionID`.

---

## ⚙️ Installation & Setup

1.  **Clone the Repo**
    ```bash
    git clone [https://github.com/yourusername/SentinelQR.git](https://github.com/yourusername/SentinelQR.git)
    cd SentinelQR
    ```

2.  **Install Dependencies**
    ```bash
    npm install
    ```

3.  **Environment Setup**
    Create a `.env` file in the root:
    ```env
    MONGO_URI=your_mongodb_connection_string
    PORT=3000
    ```

4.  **Run Locally**
    ```bash
    npm start
    ```

---

## 📝 Resume Highlights

* Developed a **Full-Stack Attendance System** using Node.js and Socket.io, reducing proxy attendance by implementing dynamic QR code rotation.
* Designed a **high-availability validation engine** that manages concurrent WebSocket connections and handles network latency via a dual-token buffering system.
* Built a **responsive teacher dashboard** featuring live data visualization and PDF export functionality for administrative compliance.

---

