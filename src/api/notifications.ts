import { apiClient } from './client';

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  isRead: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface NotificationStats {
  totalNotifications: number;
  unreadNotifications: number;
  todayNotifications: number;
  weekNotifications: number;
  notificationsByType: Array<{
    type: string;
    count: number;
  }>;
}

export interface PaginatedNotifications {
  notifications: Notification[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface SystemAnnouncement {
  title: string;
  message: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  targetRoles?: string[];
  targetUsers?: string[];
}

export interface EmergencyAlert {
  title: string;
  message: string;
  actionRequired?: boolean;
  evacuationRequired?: boolean;
}

class NotificationService {
  // Get user notifications with pagination and filtering
  async getNotifications(params?: {
    page?: number;
    limit?: number;
    unreadOnly?: boolean;
    type?: string;
  }): Promise<PaginatedNotifications> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.append('page', params.page.toString());
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.unreadOnly) queryParams.append('unreadOnly', params.unreadOnly.toString());
    if (params?.type) queryParams.append('type', params.type);

    const url = `/notifications?${queryParams.toString()}`;

    // Retry on 429 with exponential backoff
    const maxRetries = 3;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await apiClient.get(url);
        return response.data;
      } catch (err: any) {
        const status = err?.response?.status;
        if (status === 429 && attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 500; // 500ms, 1s, 2s, ...
          await new Promise(res => setTimeout(res, delay));
          continue;
        }
        throw err;
      }
    }
    // Should not reach here; throw generic error
    throw new Error('Failed to fetch notifications');
  }

  // Get unread notifications count
  async getUnreadCount(): Promise<{ count: number }> {
    const response = await apiClient.get(`/notifications/unread-count`);
    return response.data;
  }

  // Mark notification as read
  async markAsRead(notificationId: string): Promise<{ message: string; notification: Notification }> {
    const response = await apiClient.patch(`/notifications/${notificationId}/read`, {});
    return response.data;
  }

  // Mark all notifications as read
  async markAllAsRead(): Promise<{ message: string; updatedCount: number }> {
    const response = await apiClient.patch(`/notifications/mark-all-read`, {});
    return response.data;
  }

  // Delete notification
  async deleteNotification(notificationId: string): Promise<{ message: string }> {
    const response = await apiClient.delete(`/notifications/${notificationId}`);
    return response.data;
  }

  // Create system announcement (Admin/HR only)
  async createSystemAnnouncement(announcement: SystemAnnouncement): Promise<{ message: string; announcement: SystemAnnouncement & { createdBy: string; createdAt: Date } }> {
    const response = await apiClient.post(`/notifications/system-announcement`, announcement);
    return response.data;
  }

  // Send emergency alert (Admin only)
  async sendEmergencyAlert(alert: EmergencyAlert): Promise<{ message: string; alert: EmergencyAlert & { createdBy: string; createdAt: Date } }> {
    const response = await apiClient.post(`/notifications/emergency-alert`, alert);
    return response.data;
  }

  // Get notification statistics (for admins)
  async getNotificationStats(): Promise<NotificationStats> {
    const response = await apiClient.get(`/notifications/stats`);
    return response.data;
  }
}

export const notificationService = new NotificationService();
export default notificationService;