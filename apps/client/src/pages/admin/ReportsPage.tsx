import { useEffect, useState } from 'react';
import { Table, Button, Tag, Modal, Descriptions, Timeline, Space, message } from 'antd';
import { FileTextOutlined, EyeOutlined } from '@ant-design/icons';
import { api, type DispositionReport } from '../../api';
import { ROLE_LABELS, ROLE_COLORS, CALL_STATUS_LABELS, CALL_STATUS_COLORS } from '../../constants';

export default function ReportsPage() {
  const [reports, setReports] = useState<DispositionReport[]>([]);
  const [detailOpen, setDetailOpen] = useState(false);
  const [current, setCurrent] = useState<DispositionReport | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchReports = async () => {
    setLoading(true);
    try {
      setReports(await api.getReports());
    } catch {
      message.error('加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchReports(); }, []);

  const openDetail = (report: DispositionReport) => {
    setCurrent(report);
    setDetailOpen(true);
  };

  const columns = [
    {
      title: '老人',
      dataIndex: 'elderName',
      key: 'elder',
      width: 100,
      render: (n: string) => <span style={{ fontWeight: 600 }}>{n}</span>,
    },
    { title: '事件类型', dataIndex: 'eventType', key: 'type', width: 100 },
    { title: '摘要', dataIndex: 'summary', key: 'summary', ellipsis: true },
    {
      title: '接通人',
      dataIndex: 'resolvedByName',
      key: 'resolver',
      width: 100,
      render: (n: string | null) => n ? <Tag color="green">{n}</Tag> : <Tag>无人接通</Tag>,
    },
    {
      title: '生成时间',
      dataIndex: 'createdAt',
      key: 'time',
      width: 170,
      render: (t: string) => new Date(t).toLocaleString('zh-CN'),
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_: unknown, record: DispositionReport) => (
        <Button size="small" icon={<EyeOutlined />} onClick={() => openDetail(record)}>
          查看详情
        </Button>
      ),
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>
          <FileTextOutlined style={{ marginRight: 8 }} />
          处置报告
        </h2>
      </div>
      <Table
        loading={loading}
        dataSource={reports}
        columns={columns}
        rowKey="id"
        size="middle"
        locale={{ emptyText: '暂无处置报告' }}
      />

      <Modal
        title={<Space><FileTextOutlined />处置报告详情</Space>}
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        footer={null}
        width={720}
      >
        {current && (
          <>
            <Descriptions column={2} size="small" bordered style={{ marginBottom: 16 }}>
              <Descriptions.Item label="老人姓名">{current.elderName}</Descriptions.Item>
              <Descriptions.Item label="事件类型">{current.eventType}</Descriptions.Item>
              <Descriptions.Item label="事件描述" span={2}>{current.eventDescription}</Descriptions.Item>
              <Descriptions.Item label="处置摘要" span={2}>{current.summary}</Descriptions.Item>
              <Descriptions.Item label="接通响应人">
                {current.resolvedByName ? <Tag color="green">{current.resolvedByName}</Tag> : '无人接通'}
              </Descriptions.Item>
              <Descriptions.Item label="报告生成时间">
                {new Date(current.createdAt).toLocaleString('zh-CN')}
              </Descriptions.Item>
            </Descriptions>

            <div style={{ marginBottom: 8, fontWeight: 600 }}>处置措施</div>
            <div style={{ marginBottom: 16, paddingLeft: 12 }}>
              {current.actions.map((a, i) => (
                <div key={i} style={{ marginBottom: 4 }}>
                  <Tag color="blue">{i + 1}</Tag> {a}
                </div>
              ))}
            </div>

            <div style={{ marginBottom: 8, fontWeight: 600 }}>呼叫链路时间线</div>
            <Timeline
              items={current.callTimeline.map((t, i) => ({
                color: t.status === 'connected' ? 'green' : t.status === 'ringing' ? 'blue' : 'red',
                children: (
                  <div key={i}>
                    <Space>
                      <Tag color={ROLE_COLORS[t.contactRole]}>{ROLE_LABELS[t.contactRole]}</Tag>
                      <span style={{ fontWeight: 600 }}>{t.contactName}</span>
                      <span style={{ color: '#999' }}>{t.contactPhone}</span>
                    </Space>
                    <div style={{ marginTop: 4 }}>
                      <Tag color={CALL_STATUS_COLORS[t.status]}>{CALL_STATUS_LABELS[t.status]}</Tag>
                      <span style={{ fontSize: 12, color: '#999' }}>
                        呼叫: {new Date(t.calledAt).toLocaleString('zh-CN')}
                      </span>
                      {t.answeredAt && (
                        <span style={{ fontSize: 12, color: '#52c41a', marginLeft: 12 }}>
                          接通: {new Date(t.answeredAt).toLocaleString('zh-CN')}
                          {t.duration && ` · ${t.duration}秒`}
                        </span>
                      )}
                    </div>
                  </div>
                ),
              }))}
            />
          </>
        )}
      </Modal>
    </div>
  );
}
