import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { careApi } from '../services/api';
import { useToast } from './ToastContext';

const RealtimeContext = createContext();

const SOCKET_URL = import.meta.env.VITE_API_BASE_URL || undefined;

export function RealtimeProvider({ children }) {
  const [connected, setConnected] = useState(false);
  const [apiOnline, setApiOnline] = useState(null);
  const [aiMode, setAiMode] = useState('Checking...');
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [lastUpdateTs, setLastUpdateTs] = useState(Date.now());
  const { addToast } = useToast();

  const refreshNotifications = useCallback(async () => {
    try {
      const data = await careApi.listNotifications();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unread_count || 0);
    } catch {
      // handled silently in background polling
    }
  }, []);

  const checkSystemHealth = useCallback(async () => {
    try {
      const data = await careApi.getHealth();
      setApiOnline(data.status === 'healthy');
      setAiMode(data.ai_mode || 'Local NLP Demo Mode');
    } catch {
      setApiOnline(false);
      setAiMode('Backend Offline');
    }
  }, []);

  const markAllRead = useCallback(async () => {
    try {
      await careApi.markNotificationsRead();
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      addToast('Could not mark notifications as read.', 'error');
    }
  }, [addToast]);

  const triggerManualRefresh = useCallback(() => {
    setLastUpdateTs(Date.now());
    refreshNotifications();
    checkSystemHealth();
  }, [refreshNotifications, checkSystemHealth]);

  useEffect(() => {
    checkSystemHealth();
    refreshNotifications();

    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
    });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('new_emergency_alert', (payload) => {
      const alert = payload?.alert;
      if (alert) {
        addToast(
          `CRITICAL ALERT (${alert.alert_code}): ${alert.patient_name} requires immediate review.`,
          'error',
          7000
        );
      }
      refreshNotifications();
      setLastUpdateTs(Date.now());
    });

    socket.on('alert_acknowledged', () => {
      refreshNotifications();
      setLastUpdateTs(Date.now());
    });

    socket.on('dashboard_updated', () => {
      refreshNotifications();
      setLastUpdateTs(Date.now());
    });

    // Light auto-refresh fallback every 30s
    const interval = setInterval(() => {
      checkSystemHealth();
      refreshNotifications();
    }, 30000);

    return () => {
      clearInterval(interval);
      socket.disconnect();
    };
  }, [addToast, checkSystemHealth, refreshNotifications]);

  return (
    <RealtimeContext.Provider
      value={{
        connected,
        apiOnline,
        aiMode,
        notifications,
        unreadCount,
        lastUpdateTs,
        refreshNotifications,
        markAllRead,
        triggerManualRefresh,
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime() {
  return useContext(RealtimeContext);
}
