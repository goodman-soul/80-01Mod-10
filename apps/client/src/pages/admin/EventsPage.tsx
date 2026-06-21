import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Card, Table, Button, Modal, Form, Input, Select, Tag, Space, Steps, Timeline, message, Badge, Descriptions, Divider, Alert, Progress, Tooltip,
} from 'antd';
import {
  AlertOutlined, PhoneOutlined, CheckCircleOutlined, CloseCircleOutlined, RightOutlined, ClockCircleOutlined,
} from '@ant-design/icons';
import { api, type Elder, type EmergencyEvent, type CallAttempt } from '../../api';
import { ROLE_LABELS, ROLE_COLORS, CALL_STATUS_LABELS, CALL_STATUS_COLORS, EVENT_STATUS_LABELS, EVENT_STATUS_COLORS } from '../../constants';

const EVENT_TYPES = [
  { value: 'fall', label: '跌倒' },
  { value: 'heart', label: '心脏不适' },
  { value: 'fire', label: '火灾' },
  { value: 'gas', label: '燃气泄漏' },
  { value: 'other', label: '其他' },
];

const DEFAULT_CALL_TIMEOUT = 30;

export default function EventsPage() {
  const [elders, setElders] = useState<Elder[]>([]);
  const [events, setEvents] = useState<EmergencyEvent[]>([]);
  const [triggerOpen, setTriggerOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [currentEvent, setCurrentEvent] = useState<(EmergencyEvent & { callAttempts: CallAttempt[]; currentRinging?: CallAttempt & { timeoutSeconds: number; elapsedSeconds: number } }) | null>(null);
  const [resolveEventId, setResolveEventId] = useState('');
  const [triggerForm] = Form.useForm();
  const [resolveForm] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [polling, setPolling] = useState(false);
  const [countdown, setCountdown] = useState<number>(0);
  const [callTimeout, setCallTimeout] = useState(DEFAULT_CALL_TIMEOUT);
  const countdownTimerRef = useRef<NodeJS.Timeout | null>(null);

  const fetchElders = async () => {
    try { setElders(await api.getElders()); } catch { /* ignore */ }
  };

  const fetchCallTimeoutConfig = async () => {
    try {
      const config = await api.getCallTimeoutConfig();
      setCallTimeout(config.timeoutSeconds);
    } catch { /* ignore */ }
  };

  const fetchEvents = useCallback(async () => {
    try {
      const list = await api.getEvents();
      setEvents(list);
      const hasActive = list.some((e) => e.status === 'active');
      setPolling(hasActive);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { fetchElders(); fetchCallTimeoutConfig(); }, []);
  useEffect(() => { fetchEvents(); }, [fetchEvents]);

  useEffect(() => {
    if (!polling) return;
    const timer = setInterval(fetchEvents, 3000);
    return () => clearInterval(timer);
  }, [polling, fetchEvents]);

  useEffect(() => {
    if (currentEvent?.currentRinging && currentEvent.status === 'active') {
      const timeout = currentEvent.currentRinging.timeoutSeconds || callTimeout;
      const elapsed = currentEvent.currentRinging.elapsedSeconds || 0;
      setCountdown(Math.max(0, timeout - elapsed));
    }
    return () => {
      if (countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
    };
  }, [currentEvent?.id, currentEvent?.currentRinging?.id, currentEvent?.status, callTimeout]);

  useEffect(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (currentEvent?.currentRinging && currentEvent.status === 'active') {
      countdownTimerRef.current = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            if (currentEvent.id) {
              api.getEvent(currentEvent.id).then((updated) => {
                setCurrentEvent(updated);
                fetchEvents();
              }).catch(() => {});
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current);
      }
    };
  }, [currentEvent?.id, currentEvent?.currentRinging?.id, currentEvent?.status, fetchEvents]);

  const handleTrigger = async () => {
    try {
      const values = await triggerForm.validateFields();
      const result = await api.triggerEvent(values);
      message.success('突发事件已触发，系统正在按优先级呼叫联系人');
      setTriggerOpen(false);
      triggerForm.resetFields();
      fetchEvents();
      const initialEvent: EmergencyEvent & { callAttempts: CallAttempt[]; currentRinging?: typeof result.currentCall } = {
        ...result.event,
        callAttempts: result.currentCall ? [result.currentCall] : [],
        currentRinging: result.currentCall ?? undefined,
      };
      setCurrentEvent(initialEvent);
      setDetailOpen(true);
    } catch {
      message.error('触发失败');
    }
  };

  const handleRecordResult = async (eventId: string, attemptId: string, status: string) => {
    try {
      const result = await api.recordCallResult(eventId, attemptId, {
        status,
        duration: status === 'connected' ? Math.floor(Math.random() * 120 + 30) : undefined,
      });
      message.success(
        status === 'connected'
          ? '已接通！事件将等待处置'
          : `已记录为${CALL_STATUS_LABELS[status]}，系统自动转接下一位联系人`,
      );
      fetchEvents();
      if (currentEvent?.id === eventId) {
        const updated = await api.getEvent(eventId);
        setCurrentEvent(updated);
      }
    } catch {
      message.error('操作失败');
    }
  };

  const handleResolve = async () => {
    try {
      const values = await resolveForm.validateFields();
      await api.resolveEvent(resolveEventId, {
        summary: values.summary,
        actions: values.actions.split('\n').filter((s: string) => s.trim()),
      });
      message.success('事件已处置，报告已生成');
      setResolveOpen(false);
      resolveForm.resetFields();
      fetchEvents();
    } catch {
      message.error('处置失败');
    }
  };

  const openDetail = async (eventId: string) => {
    try {
      const detail = await api.getEvent(eventId);
      setCurrentEvent(detail);
      setDetailOpen(true);
    } catch {
      message.error('加载失败');
    }
  };

  const columns = [
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (s: string, record: EmergencyEvent) => (
        <Space direction="vertical" size={0}>
          <Badge color={EVENT_STATUS_COLORS[s]} text={EVENT_STATUS_LABELS[s]} />
          {s === 'active' && record.currentContactIndex > 0 && (
            <span style={{ fontSize: 11, color: '#666' }}>
              第 {record.currentContactIndex + 1} 级
            </span>
          )}
        </Space>
      ),
    },
    { title: '事件类型', dataIndex: 'type', key: 'type', width: 100 },
    {
      title: '老人',
      dataIndex: 'elderId',
      key: 'elder',
      width: 100,
      render: (id: string) => elders.find((e) => e.id === id)?.name ?? id,
    },
    { title: '描述', dataIndex: 'description', key: 'desc' },
    {
      title: '发生时间',
      dataIndex: 'createdAt',
      key: 'time',
      width: 170,
      render: (t: string) => new Date(t).toLocaleString('zh-CN'),
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_: unknown, record: EmergencyEvent) => (
        <Space>
          <Button size="small" onClick={() => openDetail(record.id)}>
            查看详情
          </Button>
          {record.status === 'active' && (
            <Button
              size="small"
              type="primary"
              onClick={() => { setResolveEventId(record.id); setResolveOpen(true); }}
            >
              处置
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const renderCallSteps = () => {
    if (!currentEvent) return null;
    const attempts = currentEvent.callAttempts ?? [];
    const totalContacts = elders
      .find((e) => e.id === currentEvent.elderId)
      ?.id ?? '';

    return (
      <div>
        {currentEvent.currentRinging && currentEvent.status === 'active' && (
          <Alert
            message={
              <Space>
                <PhoneOutlined style={{ color: '#fa8c16' }} spin />
                <span>正在呼叫：{currentEvent.currentRinging.contactName}（{ROLE_LABELS[currentEvent.currentRinging.contactRole]}）</span>
              </Space>
            }
            description={
              <div style={{ marginTop: 8 }}>
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Space>
                    <ClockCircleOutlined style={{ color: countdown <= 10 ? '#f5222d' : '#fa8c16' }} />
                    <span style={{ fontWeight: 600, color: countdown <= 10 ? '#f5222d' : '#fa8c16' }}>
                      倒计时：{countdown}秒
                    </span>
                    <span style={{ color: '#999' }}>
                      （{callTimeout}秒未接听自动转下一位）
                    </span>
                  </Space>
                  <Progress
                    percent={Math.round(((callTimeout - countdown) / callTimeout) * 100)}
                    showInfo={false}
                    strokeColor={countdown <= 10 ? '#f5222d' : '#fa8c16'}
                    size="small"
                    style={{ marginTop: 4 }}
                  />
                </Space>
              </div>
            }
            type="warning"
            showIcon={false}
            style={{ marginBottom: 16 }}
          />
        )}
        <Steps
          direction="vertical"
          size="small"
          current={attempts.findIndex((a) => a.status === 'ringing')}
          items={attempts.map((a, index) => ({
            title: (
              <Space>
                <Tag color={ROLE_COLORS[a.contactRole]}>第{index + 1}级 · {ROLE_LABELS[a.contactRole]}</Tag>
                <span style={{ fontWeight: 600 }}>{a.contactName}</span>
                <span style={{ color: '#999' }}>{a.contactPhone}</span>
              </Space>
            ),
            description: (
              <div style={{ marginTop: 4 }}>
                <Tag color={CALL_STATUS_COLORS[a.status]}>{CALL_STATUS_LABELS[a.status]}</Tag>
                <span style={{ fontSize: 12, color: '#999' }}>
                  呼叫时间: {new Date(a.calledAt).toLocaleString('zh-CN')}
                </span>
                {a.status === 'ringing' && (
                  <div style={{ marginTop: 8 }}>
                    <Space wrap>
                      <Tooltip title="确认对方已接听">
                        <Button
                          type="primary"
                          size="small"
                          icon={<CheckCircleOutlined />}
                          style={{ background: '#52c41a', borderColor: '#52c41a' }}
                          onClick={() => handleRecordResult(currentEvent.id, a.id, 'connected')}
                        >
                          已接通
                        </Button>
                      </Tooltip>
                      <Tooltip title="对方未接听，自动转下一位">
                        <Button
                          danger
                          size="small"
                          icon={<CloseCircleOutlined />}
                          onClick={() => handleRecordResult(currentEvent.id, a.id, 'no_answer')}
                        >
                          未接听 → 转下一位
                        </Button>
                      </Tooltip>
                      <Tooltip title="对方占线，自动转下一位">
                        <Button
                          size="small"
                          onClick={() => handleRecordResult(currentEvent.id, a.id, 'busy')}
                        >
                          占线 → 转下一位
                        </Button>
                      </Tooltip>
                    </Space>
                  </div>
                )}
                {a.answeredAt && (
                  <div style={{ fontSize: 12, color: '#52c41a', marginTop: 4 }}>
                    接通时间: {new Date(a.answeredAt).toLocaleString('zh-CN')}
                    {a.duration && ` · 通话 ${a.duration}秒`}
                  </div>
                )}
                {a.status === 'no_answer' && !a.answeredAt && (
                  <div style={{ fontSize: 12, color: '#f5222d', marginTop: 4 }}>
                    未接听 → 系统已自动转接下一级联系人
                  </div>
                )}
              </div>
            ),
            status: a.status === 'ringing' ? 'process' : a.status === 'connected' ? 'finish' : 'error' as const,
          }))}
        />
        {currentEvent.currentContactIndex > 0 && !currentEvent.currentRinging && currentEvent.status === 'active' && (
          <Alert
            message="所有联系人呼叫完毕，等待人工干预"
            type="error"
            showIcon
            style={{ marginTop: 16 }}
          />
        )}
      </div>
    );
  };

  const renderDetailModal = () => (
    <Modal
      title={
        <Space>
          <AlertOutlined style={{ color: '#f5222d' }} />
          <span>事件详情 · {currentEvent?.type}</span>
          {currentEvent?.status === 'active' && (
            <Badge color="red" text="自动分级呼叫中" />
          )}
          {currentEvent?.status === 'resolved' && <Badge color="green" text="已处置" />}
        </Space>
      }
      open={detailOpen}
      onCancel={() => setDetailOpen(false)}
      footer={null}
      width={760}
    >
      {currentEvent?.status === 'active' && (
        <Alert
          message="自动分级呼叫进行中"
          description={
            <div>
              系统正按优先级自动呼叫联系人。若当前联系人不接听，{callTimeout}秒后将自动转至下一位，无需手动操作。
              <br />
              您也可以手动标记通话结果来加快流程。
            </div>
          }
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
        />
      )}
      <Descriptions column={2} size="small" bordered style={{ marginBottom: 16 }}>
        <Descriptions.Item label="老人">
          {elders.find((e) => e.id === currentEvent?.elderId)?.name}
        </Descriptions.Item>
        <Descriptions.Item label="事件类型">
          <Tag color={EVENT_STATUS_COLORS[currentEvent?.status ?? 'active']}>
            {currentEvent?.type}
          </Tag>
        </Descriptions.Item>
        <Descriptions.Item label="描述" span={2}>{currentEvent?.description}</Descriptions.Item>
        <Descriptions.Item label="发生时间">
          {currentEvent?.createdAt && new Date(currentEvent.createdAt).toLocaleString('zh-CN')}
        </Descriptions.Item>
        <Descriptions.Item label="当前呼叫级别">
          {currentEvent?.status === 'active' ? (
            <Tag color={currentEvent?.currentRinging ? '#1890ff' : '#f5222d'}>
              {currentEvent?.currentRinging
                ? `第 ${(currentEvent.currentContactIndex + 1)} 级 · ${ROLE_LABELS[currentEvent.currentRinging.contactRole]}`
                : '已完成所有级别呼叫'}
            </Tag>
          ) : (
            <Tag color="green">已完成</Tag>
          )}
        </Descriptions.Item>
        {currentEvent?.resolvedAt && (
          <Descriptions.Item label="处置时间" span={2}>
            {new Date(currentEvent.resolvedAt).toLocaleString('zh-CN')}
          </Descriptions.Item>
        )}
      </Descriptions>
      <Divider orientation="left">
        <Space>
          <PhoneOutlined />
          呼叫链路
          {currentEvent?.callAttempts && (
            <Tag color="blue">{currentEvent.callAttempts.length} 次呼叫</Tag>
          )}
        </Space>
      </Divider>
      {renderCallSteps()}
    </Modal>
  );

  const renderResolveModal = () => (
    <Modal
      title="事件处置"
      open={resolveOpen}
      onOk={handleResolve}
      onCancel={() => setResolveOpen(false)}
      okText="完成处置并生成报告"
    >
      <Alert
        message="完成处置后将自动生成简短处置报告，家属仅可查看与自己相关的部分。"
        type="info"
        style={{ marginBottom: 16 }}
      />
      <Form form={resolveForm} layout="vertical">
        <Form.Item name="summary" label="处置摘要" rules={[{ required: true, message: '请输入' }]}>
          <Input.TextArea rows={3} placeholder="简要描述处置情况" />
        </Form.Item>
        <Form.Item name="actions" label="处置措施（每行一条）" rules={[{ required: true, message: '请输入' }]}>
          <Input.TextArea rows={4} placeholder={"已通知家属王明前往查看\n社区医生陈医生远程指导用药\n物业协助开门进入"} />
        </Form.Item>
      </Form>
    </Modal>
  );

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0 }}>
          <AlertOutlined style={{ color: '#f5222d', marginRight: 8 }} />
          突发事件监控
        </h2>
        <Button type="primary" icon={<AlertOutlined />} onClick={() => setTriggerOpen(true)}>
          触发突发事件
        </Button>
      </div>

      {events.some((e) => e.status === 'active') && (
        <Alert
          message={`当前有 ${events.filter((e) => e.status === 'active').length} 个活跃突发事件正在分级呼叫中`}
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
        />
      )}

      <Table
        loading={loading}
        dataSource={events}
        columns={columns}
        rowKey="id"
        size="middle"
        locale={{ emptyText: '暂无突发事件' }}
      />

      <Modal
        title="触发突发事件"
        open={triggerOpen}
        onOk={handleTrigger}
        onCancel={() => setTriggerOpen(false)}
        okText="触发并开始呼叫"
      >
        <Form form={triggerForm} layout="vertical">
          <Form.Item name="elderId" label="老人" rules={[{ required: true, message: '请选择' }]}>
            <Select placeholder="选择老人">
              {elders.map((e) => (
                <Select.Option key={e.id} value={e.id}>{e.name} ({e.age}岁)</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="type" label="事件类型" rules={[{ required: true, message: '请选择' }]}>
            <Select options={EVENT_TYPES} placeholder="选择事件类型" />
          </Form.Item>
          <Form.Item name="description" label="事件描述" rules={[{ required: true, message: '请输入' }]}>
            <Input.TextArea rows={3} placeholder="描述突发情况" />
          </Form.Item>
        </Form>
      </Modal>

      {renderDetailModal()}
      {renderResolveModal()}
    </div>
  );
}
