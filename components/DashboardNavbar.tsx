"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  alertCircleOutline,
  checkmarkCircleOutline,
  chevronDownOutline,
  closeCircleOutline,
  notificationsOutline,
  personOutline,
  returnDownBackOutline,
  timeOutline,
} from "ionicons/icons";
import { IonIcon } from "@ionic/react";
import {
  ApiError,
  type AppNotification,
  cacheCurrentUser,
  clearSessionData,
  getCurrentUser,
  getNotifications,
  getSessionUser,
  getUnreadNotificationCount,
  logout,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/api";

const POLL_INTERVAL_MS = 60_000;

function timeAgo(value: string) {
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return "";
  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
}

function notificationIcon(type: string) {
  if (type === "payment_succeeded") return checkmarkCircleOutline;
  if (type === "payment_failed") return alertCircleOutline;
  if (type === "payment_refunded") return returnDownBackOutline;
  if (type === "subscription_expired") return timeOutline;
  if (type.startsWith("subscription_")) return closeCircleOutline;
  return notificationsOutline;
}

function notificationHref(notification: AppNotification) {
  if (notification.type === "payment_failed") {
    return "/dashboard/subs-manage";
  }
  if (
    notification.type === "subscription_expired" ||
    notification.type === "subscription_canceled_now"
  ) {
    return "/pricing";
  }
  if (notification.type.startsWith("subscription_")) {
    return "/dashboard/subs-manage";
  }
  if (notification.type.startsWith("payment_")) {
    return "/dashboard/payment-history";
  }
  return "/dashboard";
}

const subscribeToNothing = () => () => {};

export default function DashboardNavbar() {
  const router = useRouter();
  const [plansOpen, setPlansOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [profile, setProfile] = useState(() => {
    const cached = getSessionUser();
    return {
      name: [cached?.first_name, cached?.last_name].filter(Boolean).join(" "),
      image: cached?.tt_image ?? null,
    };
  });
  const [avatarFailed, setAvatarFailed] = useState(false);
  /*
   * The avatar comes from sessionStorage, which the server cannot read. Render
   * the neutral icon for the first paint so the server HTML and the hydrating
   * client agree, then swap in the cached image. useSyncExternalStore is the
   * lint-clean way to ask "am I hydrated yet?".
   */
  const mounted = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  const plansRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  const loadUnread = useCallback(async () => {
    try {
      const { unread: count } = await getUnreadNotificationCount();
      setUnread(count);
    } catch {
      // Badge is best-effort; never surface this to the user.
    }
  }, []);

  useEffect(() => {
    let active = true;
    const apply = (user: ReturnType<typeof getSessionUser>) => {
      if (!user || !active) return;
      setProfile({
        name: [user.first_name, user.last_name].filter(Boolean).join(" "),
        image: user.tt_image ?? null,
      });
    };

    apply(getSessionUser());
    getCurrentUser()
      .then((user) => {
        if (!active) return;
        cacheCurrentUser(user);
        apply(user);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const initials = useMemo(() => {
    const parts = profile.name.split(/\s+/).filter(Boolean);
    return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  }, [profile.name]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!plansRef.current?.contains(target)) setPlansOpen(false);
      if (!profileRef.current?.contains(target)) setProfileOpen(false);
      if (!notificationsRef.current?.contains(target))
        setNotificationsOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    loadUnread();
    const timer = window.setInterval(loadUnread, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [loadUnread]);

  async function toggleNotifications() {
    const next = !notificationsOpen;
    setNotificationsOpen(next);
    setPlansOpen(false);
    setProfileOpen(false);
    if (!next) return;

    setLoadingNotifications(true);
    try {
      const data = await getNotifications(1, 8);
      setNotifications(data.items);
      setUnread(data.unread);
    } catch (error) {
      if (!(error instanceof ApiError)) {
        console.error("Failed to load notifications:", error);
      }
    } finally {
      setLoadingNotifications(false);
    }
  }

  async function openNotification(notification: AppNotification) {
    if (!notification.read_at) {
      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id
            ? { ...item, read_at: new Date().toISOString() }
            : item,
        ),
      );
      setUnread((count) => Math.max(0, count - 1));
      try {
        await markNotificationRead(notification.id);
      } catch {
        // Keep the optimistic UI; the next poll will reconcile.
      }
    }
    setNotificationsOpen(false);
    router.push(notificationHref(notification));
  }

  async function markAllRead() {
    const now = new Date().toISOString();
    setNotifications((current) =>
      current.map((item) => (item.read_at ? item : { ...item, read_at: now })),
    );
    setUnread(0);
    try {
      await markAllNotificationsRead();
    } catch {
      loadUnread();
    }
  }

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);
    setProfileOpen(false);

    try {
      await logout();
    } catch (error) {
      if (error instanceof ApiError) {
        console.error("Logout API error:", error.message);
      } else {
        console.error("Logout failed:", error);
      }
    } finally {
      clearSessionData();
      router.replace("/login");
    }
  }

  return (
    <header className="dashboard-header">
      <nav className="dashboard-navbar" aria-label="Dashboard navigation">
        <Link href="/dashboard" className="dashboard-brand" aria-label="EchoStream dashboard">
          <img src="/logo.svg" alt="" aria-hidden="true" />
          <span>EchoStream</span>
        </Link>

        <div className="dashboard-nav-actions">
          <div className="dashboard-dropdown" ref={plansRef}>
            <button type="button" className="dashboard-nav-link dashboard-dropdown-trigger" aria-expanded={plansOpen} onClick={() => { setPlansOpen(!plansOpen); setProfileOpen(false); setNotificationsOpen(false); }}>
              Premium Plans
              <IonIcon icon={chevronDownOutline} aria-hidden="true" />
            </button>
            {plansOpen && (
              <div className="dashboard-menu dashboard-plans-menu">
                <Link href="/pricing" onClick={() => setPlansOpen(false)}><strong>Essential</strong><span>More power for your streams</span></Link>
                <Link href="/pricing" onClick={() => setPlansOpen(false)}><strong>Pro</strong><span>Advanced voices and features</span></Link>
              </div>
            )}
          </div>

          <Link href="/contact" className="dashboard-nav-link">Support</Link>
          <Link href="/getmobile" className="dashboard-nav-link">Download</Link>

          <div className="dashboard-notifications" ref={notificationsRef}>
            <button
              type="button"
              className="dashboard-notification-bell"
              aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
              aria-expanded={notificationsOpen}
              onClick={toggleNotifications}
            >
              <IonIcon icon={notificationsOutline} aria-hidden="true" />
              {unread > 0 && (
                <span className="dashboard-notification-badge" aria-hidden="true">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="dashboard-menu dashboard-notifications-menu">
                <div className="dashboard-notifications-head">
                  <strong>Notifications</strong>
                  {unread > 0 && (
                    <button type="button" onClick={markAllRead}>
                      Mark all read
                    </button>
                  )}
                </div>

                {loadingNotifications ? (
                  <p className="dashboard-notifications-empty">Loading…</p>
                ) : notifications.length === 0 ? (
                  <p className="dashboard-notifications-empty">
                    No notifications yet.
                  </p>
                ) : (
                  notifications.map((notification) => (
                    <button
                      key={notification.id}
                      type="button"
                      className={`dashboard-notification-item${notification.read_at ? "" : " is-unread"}`}
                      onClick={() => openNotification(notification)}
                    >
                      <IonIcon
                        icon={notificationIcon(notification.type)}
                        className="dashboard-notification-icon"
                        aria-hidden="true"
                      />
                      <span className="dashboard-notification-main">
                        <span className="dashboard-notification-title">
                          {notification.title}
                        </span>
                        <span className="dashboard-notification-body">
                          {notification.body}
                        </span>
                        <span className="dashboard-notification-time">
                          {timeAgo(notification.created_at)}
                        </span>
                      </span>
                      {!notification.read_at && (
                        <span
                          className="dashboard-notification-dot"
                          aria-label="Unread"
                        />
                      )}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="dashboard-profile" ref={profileRef}>
            <button type="button" className="dashboard-profile-trigger" aria-label="Open profile menu" aria-expanded={profileOpen} onClick={() => { setProfileOpen(!profileOpen); setPlansOpen(false); setNotificationsOpen(false); }}>
              <span className="dashboard-avatar" aria-hidden="true">
                {mounted && profile.image && !avatarFailed ? (
                  <img
                    src={profile.image}
                    alt=""
                    onError={() => setAvatarFailed(true)}
                  />
                ) : mounted && initials ? (
                  <span>{initials}</span>
                ) : (
                  <IonIcon icon={personOutline} />
                )}
              </span>
              <span className="dashboard-profile-label">Profile</span>
              <IonIcon icon={chevronDownOutline} aria-hidden="true" />
            </button>

            {profileOpen && (
              <div className="dashboard-menu dashboard-profile-menu">
                <Link href="/dashboard/personal-info" onClick={() => setProfileOpen(false)}>Account</Link>
                <button type="button" onClick={handleLogout} disabled={loggingOut}>{loggingOut ? "Logging out..." : "Log out"}</button>
              </div>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}
