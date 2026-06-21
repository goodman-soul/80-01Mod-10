import { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, Select, InputNumber, Tag, Space, Card, message, Popconfirm, Tooltip } from 'antd';
import { PlusOutlined, PhoneOutlined, DeleteOutlined, EditOutlined, ArrowUpOutlined, ArrowDownOutlined } from '@ant-design/icons';
import { api, type Elder, type EmergencyContact } from '../../api';
import { ROLE_LABELS, ROLE_COLORS } from '../../constants';

const ROLE_OPTIONS = [
  { value: 'family', label: '家属' },
  { value: 'neighbor', label: '邻里' },
  { value: 'doctor', label: '社区医生' },
  { value: 'property', label: '物业' },
];

export default function EldersPage() {
  const [elders, setElders] = useState<Elder[]>([]);
  const [contactsMap, setContactsMap] = useState<Record<string, EmergencyContact[]>>({});
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<EmergencyContact | null>(null);
  const [currentElderId, setCurrentElderId] = useState('');
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const elderList = await api.getElders();
      setElders(elderList);
      const map: Record<string, EmergencyContact[]> = {};
      await Promise.all(
        elderList.map(async (e) => {
          map[e.id] = await api.getContacts(e.id);
        }),
      );
      setContactsMap(map);
      if (expandedKeys.length === 0 && elderList.length > 0) {
        setExpandedKeys([elderList[0].id]);
      }
    } catch {
      message.error('数据加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openAddModal = (elderId: string) => {
    setCurrentElderId(elderId);
    setEditingContact(null);
    form.resetFields();
    form.setFieldsValue({ priority: (contactsMap[elderId]?.length ?? 0) + 1 });
    setModalOpen(true);
  };

  const openEditModal = (contact: EmergencyContact) => {
    setCurrentElderId(contact.elderId);
    setEditingContact(contact);
    form.setFieldsValue(contact);
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (editingContact) {
        await api.updateContact(currentElderId, editingContact.id, values);
        message.success('联系人已更新');
      } else {
        await api.addContact(currentElderId, values);
        message.success('联系人已添加');
      }
      setModalOpen(false);
      fetchData();
    } catch {
      message.error('操作失败');
    }
  };

  const handleDelete = async (elderId: string, contactId: string) => {
    try {
      await api.deleteContact(elderId, contactId);
      message.success('已删除');
      fetchData();
    } catch {
      message.error('删除失败');
    }
  };

  const handleMovePriority = async (elderId: string, contactId: string, direction: 'up' | 'down') => {
    try {
      const newContacts = await api.moveContact(elderId, contactId, direction);
      setContactsMap((prev) => ({ ...prev, [elderId]: newContacts }));
      message.success(direction === 'up' ? '优先级已提升' : '优先级已降低');
    } catch {
      message.error('调整优先级失败');
    }
  };

  const elderColumns = [
    {
      title: '姓名',
      dataIndex: 'name',
      key: 'name',
      width: 100,
      render: (name: string) => <span style={{ fontWeight: 600 }}>{name}</span>,
    },
    { title: '年龄', dataIndex: 'age', key: 'age', width: 60 },
    { title: '住址', dataIndex: 'address', key: 'address' },
    {
      title: '健康状况',
      dataIndex: 'healthNotes',
      key: 'healthNotes',
      render: (notes: string) => (
        <span style={{ color: '#fa8c16' }}>{notes}</span>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 140,
      render: (_: unknown, record: Elder) => (
        <Button type="primary" icon={<PlusOutlined />} size="small" onClick={() => openAddModal(record.id)}>
          添加联系人
        </Button>
      ),
    },
  ];

  const renderExpandedRow = (elder: Elder) => {
    const contacts = contactsMap[elder.id] ?? [];
    if (contacts.length === 0) {
      return <div style={{ padding: 16, color: '#999' }}>暂无紧急联系人，请点击上方"添加联系人"</div>;
    }

    return (
      <div style={{ padding: '8px 16px' }}>
        <div style={{ marginBottom: 8, fontSize: 13, color: '#666', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>按优先级排列 · 第一位为最高优先级 · 突发事件时将按顺序自动呼叫</span>
          <span style={{ color: '#1890ff' }}>↑↓ 可调整呼叫顺序</span>
        </div>
        {contacts.map((c, idx) => (
          <Card
            key={c.id}
            size="small"
            style={{
              marginBottom: 8,
              borderLeft: `3px solid ${ROLE_COLORS[c.role]}`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Space size="middle">
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: ROLE_COLORS[c.role],
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: 13,
                  }}
                >
                  {idx + 1}
                </span>
                <span style={{ fontWeight: 600, fontSize: 15 }}>{c.name}</span>
                <Tag color={ROLE_COLORS[c.role]}>{ROLE_LABELS[c.role]}</Tag>
                <span style={{ color: '#666' }}>
                  <PhoneOutlined style={{ marginRight: 4 }} />
                  {c.phone}
                </span>
                <span style={{ color: '#999', fontSize: 13 }}>{c.relation}</span>
              </Space>
              <Space>
                <Space.Compact>
                  <Tooltip title="提高优先级">
                    <Button
                      type="text"
                      size="small"
                      icon={<ArrowUpOutlined />}
                      disabled={idx === 0}
                      onClick={() => handleMovePriority(elder.id, c.id, 'up')}
                    />
                  </Tooltip>
                  <Tooltip title="降低优先级">
                    <Button
                      type="text"
                      size="small"
                      icon={<ArrowDownOutlined />}
                      disabled={idx === contacts.length - 1}
                      onClick={() => handleMovePriority(elder.id, c.id, 'down')}
                    />
                  </Tooltip>
                </Space.Compact>
                <Button type="text" icon={<EditOutlined />} size="small" onClick={() => openEditModal(c)}>
                  编辑
                </Button>
                <Popconfirm title="确认删除此联系人？" onConfirm={() => handleDelete(elder.id, c.id)}>
                  <Button type="text" danger icon={<DeleteOutlined />} size="small">
                    删除
                  </Button>
                </Popconfirm>
              </Space>
            </div>
          </Card>
        ))}
      </div>
    );
  };

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0 }}>老人与紧急联系人管理</h2>
        <span style={{ color: '#999', fontSize: 13 }}>点击行展开查看联系人列表</span>
      </div>
      <Table
        loading={loading}
        dataSource={elders}
        columns={elderColumns}
        rowKey="id"
        expandable={{
          expandedRowKeys: expandedKeys,
          expandedRowRender: renderExpandedRow,
          onExpandedRowsChange: (keys) => setExpandedKeys(keys as string[]),
        }}
        pagination={false}
        size="middle"
      />

      <Modal
        title={editingContact ? '编辑联系人' : '添加联系人'}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        okText="保存"
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="姓名" rules={[{ required: true, message: '请输入姓名' }]}>
            <Input placeholder="联系人姓名" />
          </Form.Item>
          <Form.Item name="phone" label="电话" rules={[{ required: true, message: '请输入电话' }]}>
            <Input placeholder="联系电话" />
          </Form.Item>
          <Form.Item name="role" label="角色类型" rules={[{ required: true, message: '请选择角色' }]}>
            <Select options={ROLE_OPTIONS} placeholder="选择角色" />
          </Form.Item>
          <Form.Item name="priority" label="优先级（1最高）" rules={[{ required: true, message: '请输入优先级' }]}>
            <InputNumber min={1} max={10} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="relation" label="关系" rules={[{ required: true, message: '请输入关系' }]}>
            <Input placeholder="与老人的关系" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
