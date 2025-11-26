# **WoopzZing Chatting App**

**WoopzZing** is a sleek, modern **chatting application** that lets users connect with friends and chat in real-time. Focused on providing a clean and simple chatting experience, **WoopzZing** allows users to sign in with their **email** and start messaging their friends instantly. There are no stories or posts—just pure, simple chat functionality.

## **Features**

- **Email Login**: Users can sign in securely using their email address and password.
- **Friend List**: View and manage your friends with profile pictures, usernames, and status (online/offline).
- **Real-time Chat**: Send and receive text messages instantly, keeping the conversation flowing in real-time.
- **Theme Customization**: Toggle between **light** and **dark** modes to customize the app's appearance.
- **Search for Friends**: Easily search for friends by name or username from the home screen.
- **Friend Status**: View your friends' online/offline status with small color indicators.

---

## **Installation**

### **Prerequisites**
Before setting up WoopzZing locally, make sure you have the following installed:

- **Node.js** (for running JavaScript on the server-side)
- **npm** (Node Package Manager)

### **Steps to Run Locally**

1. **Clone the Repository**:
    ```bash
    git clone https://github.com/gopalkrishnarathod20/WoopzZing.git
    cd WoopzZing
    ```

2. **Install Dependencies**:
    Run the following command to install the necessary dependencies:
    ```bash
    npm install
    ```

3. **Set Up Database**:
    - Set up a database (e.g., **MongoDB** or **MySQL**) to store user credentials, friends, and chat messages.
    - Update the **.env** file with your database connection details.

4. **Start the Application**:
    To run the app locally, use the following command:
    ```bash
    npm run dev
    ```
    The app will be available at `http://localhost:8080`.

---

## **App Structure**

- **/src**: Contains all the source code for the frontend.
  - **/components**: Reusable UI components like Navbar, Friend List, Chat Interface.
  - **/screens**: The main screens such as the **Home Screen** (Friend List) and **Chat Screen**.
  - **/assets**: Images, icons, and static resources.
  - **/utils**: Utility functions for handling tasks like login, theme switching, and friend searching.

- **/server**: Contains the backend logic for handling user authentication, chats, and database interaction.
  - **auth.js**: Manages user login and registration via email.
  - **chat.js**: Handles real-time messaging.
  - **friends.js**: Manages friend requests, friend list, and status updates.

---

## **How to Use**

### **1. Login with Email**
- Upon launching the app, you will be prompted to log in using your **email** and **password**.
- New users can register with their email, and existing users can log in using their credentials.

### **2. View Your Friends**
- After logging in, you'll be directed to the **Home Screen** where you can see your **friends list**.
- Each friend will have their **profile picture**, **username**, and **online/offline status** displayed.
- Use the **search bar** to find specific friends by name or username.

### **3. Start Chatting**
- Click on any friend from the **Friend List** to open the **Chat Screen**.
- Here you can send and receive real-time messages.
- Messages will update immediately as new messages are received, keeping your conversation seamless.

### **4. Toggle Between Light and Dark Mode**
- You can toggle between **Light Mode** and **Dark Mode** using the **theme toggle** button in the top right corner of the navbar.
- The toggle offers a simple way to customize your app’s appearance.

---

## **Future Features**

While the current version focuses on the basics of chatting and friend management, future updates will include:

- **Voice and Video Calls**: Ability to make voice and video calls with friends.
- **Media Sharing**: Send and receive images, videos, and files in chats.
- **Group Chats**: Create group chats for multi-user conversations.

---

## **Contributing**

We welcome contributions to **WoopzZing**! If you'd like to help improve the app, here's how to contribute:

1. **Fork the repository** on GitHub.
2. **Create a new branch** (`git checkout -b feature-branch`).
3. Make your changes and **commit** them (`git commit -m "Add new feature"`).
4. **Push** your branch (`git push origin feature-branch`).
5. Create a **Pull Request** on GitHub.

---

## **License**

This project is licensed under the MIT License – see the [LICENSE](LICENSE) file for details.

---

## **Contact**

If you have any questions, feedback, or suggestions, feel free to contact us:

- **Email**: gopalkrishnarathod20@gmail.com

---

