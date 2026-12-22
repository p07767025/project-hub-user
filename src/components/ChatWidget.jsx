
import React, { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import "./ChatWidget.css";

const API_URL = "https://project-hub-server-nkcs.onrender.com";
const SESSION_KEY = "projectHubStudentSession";

function ChatWidget({ projectTitle = "" }) {
  const [isOpen, setIsOpen] = useState(false);
  const [studentName, setStudentName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);

  const [student, setStudent] = useState(null);
  const [sessionToken, setSessionToken] = useState("");
  const [chatToken, setChatToken] = useState("");
  const [conversationId, setConversationId] = useState("");
  const [messages, setMessages] = useState([]);

  const [message, setMessage] = useState("");
  const [socket, setSocket] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const socketRef = useRef(null);
  const expiryTimerRef = useRef(null);

  function logout() {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }

    if (expiryTimerRef.current) {
      clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }

    localStorage.removeItem(SESSION_KEY);

    setStudent(null);
    setSessionToken("");
    setChatToken("");
    setConversationId("");
    setMessages([]);
    setPassword("");
    setShowPassword(false);
    setMessage("");
    setSocket(null);
    setError("");
  }

  function startExpiryTimer(expiresAt) {
    if (expiryTimerRef.current) {
      clearTimeout(expiryTimerRef.current);
    }

    const remaining = expiresAt - Date.now();

    if (remaining <= 0) {
      logout();
      setError("Your session expired. Please log in again.");
      return;
    }

    expiryTimerRef.current = setTimeout(() => {
      logout();
      setError("Your 12-hour session expired. Please log in again.");
    }, remaining);
  }

  // Restore student session after page refresh
  useEffect(() => {
    const savedSession = localStorage.getItem(SESSION_KEY);

    if (!savedSession) return;

    try {
      const session = JSON.parse(savedSession);

      if (
        !session.token ||
        !session.student ||
        !session.expiresAt ||
        session.expiresAt <= Date.now()
      ) {
        localStorage.removeItem(SESSION_KEY);
        return;
      }

      setStudent(session.student);
      setSessionToken(session.token);
      startExpiryTimer(session.expiresAt);
    } catch {
      localStorage.removeItem(SESSION_KEY);
    }

    return () => {
      if (expiryTimerRef.current) {
        clearTimeout(expiryTimerRef.current);
      }
    };
  }, []);

  // Student registration and login
  async function handleAuthentication(event) {
    event.preventDefault();

    if (!studentName.trim() || !password) {
      setError("Please enter your name and password.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const endpoint = isRegistering
        ? "/api/auth/student/register"
        : "/api/auth/student/login";

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          studentName: studentName.trim(),
          password
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Authentication failed.");
      }

      if (isRegistering) {
        setIsRegistering(false);
        setPassword("");
        setShowPassword(false);
        setError("Account created! Please log in.");
        return;
      }

      if (!data.token || !data.student) {
        throw new Error("Invalid login response from server.");
      }

      const expiresAt = Date.now() + 12 * 60 * 60 * 1000;

      const session = {
        token: data.token,
        student: data.student,
        expiresAt
      };

      localStorage.setItem(SESSION_KEY, JSON.stringify(session));

      setStudent(data.student);
      setSessionToken(data.token);
      setPassword("");
      setShowPassword(false);

      startExpiryTimer(expiresAt);
    } catch (err) {
      setError(err.message || "Could not log in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  // Open or create the student's conversation
  useEffect(() => {
    if (!student || !sessionToken) return;

    let active = true;

    async function openStudentConversation() {
      try {
        setError("");

        const response = await fetch(
          `${API_URL}/api/chat/conversation`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${sessionToken}`
            },
            body: JSON.stringify({ projectTitle })
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Could not open chat.");
        }

        if (!active) return;

        setConversationId(data.conversation._id);
        setChatToken(data.chatToken);
        setMessages(data.messages || []);
      } catch (err) {
        if (!active) return;

        const errorMessage = err.message || "Could not load conversation.";

        if (
          errorMessage.toLowerCase().includes("expired") ||
          errorMessage.toLowerCase().includes("login")
        ) {
          logout();
          setError("Please log in again.");
        } else {
          setError(errorMessage);
        }
      }
    }

    openStudentConversation();

    return () => {
      active = false;
    };
  }, [student, sessionToken, projectTitle]);

  // Connect to real-time chat
  useEffect(() => {
    if (!conversationId || !chatToken) return;

    let active = true;

    const newSocket = io(API_URL, {
      auth: {
        token: chatToken
      },
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000
    });

    socketRef.current = newSocket;

    async function markMessagesRead() {
      try {
        await fetch(
          `${API_URL}/api/chat/read/${conversationId}`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${chatToken}`
            }
          }
        );
      } catch (err) {
        console.error("Could not mark messages as read:", err);
      }
    }

    newSocket.on("connect", () => {
      if (!active) return;

      setError("");
      newSocket.emit("joinConversation", conversationId);
      markMessagesRead();
    });

    newSocket.on("connect_error", (err) => {
      if (!active) return;

      console.error("Socket connection error:", err.message);

      if (err.message.toLowerCase().includes("expired")) {
        logout();
        setError("Your session expired. Please log in again.");
      } else {
        setError("Chat connection failed. Please try again.");
      }
    });

    newSocket.on("newMessage", (newMessage) => {
      if (!active) return;

      if (
        String(newMessage.conversationId) !== String(conversationId)
      ) {
        return;
      }

      setMessages((previous) => {
        const exists = previous.some(
          (item) => String(item._id) === String(newMessage._id)
        );

        if (exists) return previous;

        return [...previous, newMessage];
      });

      if (newMessage.sender === "admin") {
        markMessagesRead();
      }
    });

    newSocket.on("messageError", (messageError) => {
      if (!active) return;

      setError(
        typeof messageError === "string"
          ? messageError
          : "Message could not be sent."
      );
    });

    setSocket(newSocket);

    return () => {
      active = false;
      newSocket.disconnect();

      if (socketRef.current === newSocket) {
        socketRef.current = null;
      }

      setSocket((current) =>
        current === newSocket ? null : current
      );
    };
  }, [conversationId, chatToken]);

  // Send student message
  function sendMessage(event) {
    event.preventDefault();

    const text = message.trim();

    if (!text) return;

    if (!socket || !socket.connected) {
      setError("Chat is connecting. Please try again.");
      return;
    }

    socket.emit("sendMessage", {
      conversationId,
      text
    });

    setMessage("");
    setError("");
  }

  return (
    <div className="chat-widget">
      <button
        className="chat-toggle"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Open student chat"
      >
        {isOpen ? "×" : "💬"}
      </button>

      {isOpen && (
        <div className="chat-window">
          <div className="chat-header">
            <div>
              <h3>PROJECT HUB Support</h3>
              <p>Chat with our admin</p>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close chat"
            >
              ×
            </button>
          </div>

          {!student ? (
            <form
              className="chat-start-form"
              onSubmit={handleAuthentication}
            >
              <h3>
                {isRegistering
                  ? "Create Your Account"
                  : "Welcome to PROJECT HUB!"}
              </h3>

              <p>
                {isRegistering
                  ? "Register to save your personal chat history."
                  : "Log in to continue your previous conversation."}
              </p>

              <input
                type="text"
                placeholder="Your name"
                value={studentName}
                onChange={(event) =>
                  setStudentName(event.target.value)
                }
                maxLength={80}
                required
              />

              {/* PASSWORD INPUT WITH SHOW/HIDE EYE */}
              <div className="password-input-wrapper">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password (minimum 8 characters)"
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  minLength={8}
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "🙈" : "👁"}
                </button>
              </div>

              <button type="submit" disabled={loading}>
                {loading
                  ? "Please wait..."
                  : isRegistering
                  ? "Create Account"
                  : "Login"}
              </button>

              <p>
                {isRegistering
                  ? "Already registered?"
                  : "New student?"}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setIsRegistering(!isRegistering);
                    setPassword("");
                    setShowPassword(false);
                    setError("");
                  }}
                >
                  {isRegistering ? "Login here" : "Create account"}
                </button>
              </p>

              {error && (
                <p className="chat-error">{error}</p>
              )}
            </form>
          ) : (
            <>
              <div className="chat-student-info">
                <span>Hello, {student.studentName}</span>

                <button type="button" onClick={logout}>
                  Logout
                </button>
              </div>

              {!conversationId ? (
                <p className="chat-empty">
                  Loading your conversation...
                </p>
              ) : (
                <>
                  <div className="chat-messages">
                    {messages.length === 0 && (
                      <p className="chat-empty">
                        Hello {student.studentName}! Send us a message.
                      </p>
                    )}

                    {messages.map((item) => (
                      <div
                        key={item._id}
                        className={`chat-message ${
                          item.sender === "student"
                            ? "student-message"
                            : "admin-message"
                        }`}
                      >
                        <p>{item.text}</p>

                        <small>
                          {new Date(item.createdAt).toLocaleTimeString(
                            [],
                            {
                              hour: "2-digit",
                              minute: "2-digit"
                            }
                          )}
                        </small>
                      </div>
                    ))}
                  </div>

                  <form
                    className="chat-input-area"
                    onSubmit={sendMessage}
                  >
                    <input
                      type="text"
                      placeholder="Type your message..."
                      value={message}
                      onChange={(event) =>
                        setMessage(event.target.value)
                      }
                      maxLength={2000}
                    />

                    <button
                      type="submit"
                      disabled={!message.trim() || !socket?.connected}
                    >
                      Send
                    </button>
                  </form>
                </>
              )}

              {error && (
                <p className="chat-error">{error}</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default ChatWidget;
