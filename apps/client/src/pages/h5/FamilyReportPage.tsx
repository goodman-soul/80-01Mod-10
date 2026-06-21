import { useEffect, useState } from 'react';
import { Card, Tag, List, SearchBar, ErrorBlock, Empty, Toast } from 'antd-mobile';
import { EyeInvisibleOutline, UserOutline } from 'antd-mobile-icons';
import { api, type DispositionReport } from '../../api';
import { ROLE_LABELS, ROLE_COLORS, CALL_STATUS_LABELS, CALL_STATUS_COLORS } from '../../constants';

const DEMO_FAMILY_CONTACTS = [
  { id: 'c1', name: '王明', phone: '138****1111', relation: '儿子', elderName: '王淑芳' },
  { id: 'c5', name: '李芳', phone: '139****1111', relation: '女儿', elderName: '李建国' },
  { id: 'c9', name: '张磊', phone: '137****1111', relation: '孙子', elderName: '张秀英' },
];

export default function FamilyReportPage() {
  const [selectedContactId, setSelectedContactId] = useState('');
  const [report, setReport] = useState<DispositionReport | null>(null);
  const [allReports, setAllReports] = useState<DispositionReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    api.getReports().then(setAllReports).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedContactId || allReports.length === 0) return;
    setLoading(true);
    setReport(null);
    const selectedContact = DEMO_FAMILY_CONTACTS.find((c) => c.id === selectedContactId);
    const relatedReports = allReports.filter((r) => {
      if (!selectedContact) return false;
      return r.callTimeline.some(
        (t) => t.contactRole === 'family' && t.contactName === selectedContact.name,
      ) || r.elderName === selectedContact.elderName;
    });

    if (relatedReports.length === 0) {
      setLoading(false);
      return;
    }

    const latestReport = relatedReports[0];
    api.getFamilyReport(latestReport.id, selectedContactId)
      .then((r) => {
        setReport(r);
        if (!r) {
          Toast.show({ content: '暂无与您相关的处置报告', icon: 'fail' });
        }
      })
      .catch(() => setReport(null))
      .finally(() => setLoading(false));
  }, [selectedContactId, allReports]);

  const filteredContacts = DEMO_FAMILY_CONTACTS.filter(
    (c) => c.name.includes(searchText) || c.elderName.includes(searchText),
  );

  return (
    <div style={{ padding: '0 4px' }}>
      <Card style={{ marginBottom: 12, borderRadius: 12 }}>
        <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, color: '#333' }}>
          <UserOutline style={{ marginRight: 6, color: '#1890ff' }} />
          选择您的身份查看报告
        </div>
        <div style={{ fontSize: 12, color: '#999', marginBottom: 12, padding: '8px 12px', background: '#f6ffed', borderRadius: 8, borderLeft: '3px solid #52c41a' }}>
          <EyeInvisibleOutline style={{ marginRight: 4 }} />
          为保护隐私，您只能查看与本人相关的通话记录和处置信息
        </div>
        <SearchBar
          placeholder="搜索姓名或老人姓名"
          style={{ marginBottom: 12 }}
          value={searchText}
          onChange={setSearchText}
        />
        <List style={{ '--border-top': 'none', '--border-bottom': 'none' }}>
          {filteredContacts.map((c) => (
            <List.Item
              key={c.id}
              onClick={() => setSelectedContactId(c.id)}
              style={{
                background: selectedContactId === c.id ? '#e6f7ff' : 'transparent',
                borderRadius: 8,
                marginBottom: 4,
                padding: '12px 16px',
              }}
              description={
                <div style={{ fontSize: 12, color: '#999' }}>
                  <div>{c.phone}</div>
                  <div>老人：{c.elderName} · {c.relation}</div>
                </div>
              }
              extra={selectedContactId === c.id ? <Tag color="primary" style={{ borderRadius: 10 }}>已选择</Tag> : null}
            >
              <span style={{ fontWeight: 600 }}>{c.name}</span>
            </List.Item>
          ))}
          {filteredContacts.length === 0 && (
            <Empty description="未找到匹配的联系人" style={{ padding: '24px 0' }} />
          )}
        </List>
      </Card>

      {!selectedContactId && (
        <ErrorBlock description="请先选择您的身份以查看相关报告" status="default" />
      )}

      {selectedContactId && loading && (
        <Card style={{ borderRadius: 12 }}>
          <div style={{ textAlign: 'center', color: '#999', padding: 24 }}>
            <div style={{ marginBottom: 8 }}>加载中...</div>
          </div>
        </Card>
      )}

      {selectedContactId && !loading && !report && (
        <Card style={{ borderRadius: 12 }}>
          <Empty
            description={
              <div style={{ color: '#999' }}>
                <div style={{ marginBottom: 4 }}>暂无与您相关的处置报告</div>
                <div style={{ fontSize: 12 }}>系统仅展示与您直接相关的事件信息</div>
              </div>
            }
            style={{ padding: '24px 0' }}
          />
        </Card>
      )}

      {report && (
        <Card style={{ borderRadius: 12 }}>
          <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>
            📋 处置报告
          </div>

          <div style={{ marginBottom: 12, padding: 12, background: '#f6ffed', borderRadius: 8 }}>
            <div style={{ fontSize: 13, color: '#52c41a', fontWeight: 600, marginBottom: 4 }}>
              ✓ 隐私过滤已生效
            </div>
            <div style={{ fontSize: 12, color: '#666' }}>
              本报告仅展示与您相关的内容，其他家属信息已脱敏
            </div>
          </div>

          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 13, color: '#999', marginBottom: 4 }}>老人姓名</div>
            <div style={{ fontWeight: 600, fontSize: 15 }}>{report.elderName}</div>
          </div>

          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 13, color: '#999', marginBottom: 4 }}>事件类型</div>
            <Tag color="red" fill="outline" round style={{ fontSize: 13 }}>{report.eventType}</Tag>
          </div>

          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 13, color: '#999', marginBottom: 4 }}>事件描述</div>
            <div style={{ lineHeight: 1.6 }}>{report.eventDescription}</div>
          </div>

          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 13, color: '#999', marginBottom: 4 }}>处置摘要</div>
            <div style={{ color: '#1890ff', lineHeight: 1.6, padding: 8, background: '#e6f7ff', borderRadius: 6 }}>
              {report.summary}
            </div>
          </div>

          {report.actions.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 13, color: '#999', marginBottom: 8 }}>与家属相关的处置措施</div>
              {report.actions.map((a, i) => (
                <div key={i} style={{
                  marginBottom: 6,
                  padding: '8px 12px',
                  background: '#fafafa',
                  borderRadius: 6,
                  fontSize: 13,
                  display: 'flex',
                  alignItems: 'flex-start',
                }}>
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 20,
                    height: 20,
                    borderRadius: '50%',
                    background: '#1890ff',
                    color: '#fff',
                    fontSize: 11,
                    marginRight: 8,
                    flexShrink: 0,
                    marginTop: 1,
                  }}>
                    {i + 1}
                  </span>
                  <span style={{ flex: 1 }}>{a}</span>
                </div>
              ))}
            </div>
          )}

          {report.callTimeline.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 13, color: '#999', marginBottom: 8 }}>与您相关的通话记录</div>
              {report.callTimeline.map((t, i) => (
                <Card key={i} style={{ marginBottom: 8, borderRadius: 8, background: '#fafafa', border: 'none' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <Tag color={ROLE_COLORS[t.contactRole]} fill="outline" round style={{ fontSize: 11 }}>
                      {ROLE_LABELS[t.contactRole]}
                    </Tag>
                    <Tag color={CALL_STATUS_COLORS[t.status]} fill="outline" round style={{ fontSize: 11 }}>
                      {CALL_STATUS_LABELS[t.status]}
                    </Tag>
                  </div>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>{t.contactName}</div>
                  <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>{t.contactPhone}</div>
                  <div style={{ fontSize: 12, color: '#666' }}>
                    呼叫时间: {new Date(t.calledAt).toLocaleString('zh-CN')}
                  </div>
                  {t.answeredAt && (
                    <div style={{ fontSize: 12, color: '#52c41a', marginTop: 4 }}>
                      ✓ 接通时间: {new Date(t.answeredAt).toLocaleString('zh-CN')}
                      {t.duration && ` · 通话 ${t.duration}秒`}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}

          {report.resolvedByName && (
            <div style={{ marginBottom: 12, padding: 12, background: '#f6ffed', borderRadius: 8 }}>
              <div style={{ fontSize: 13, color: '#52c41a', fontWeight: 600 }}>
                最终联系人：{report.resolvedByName}
              </div>
            </div>
          )}

          <div style={{ fontSize: 12, color: '#ccc', textAlign: 'center', marginTop: 12, paddingTop: 12, borderTop: '1px solid #f0f0f0' }}>
            报告生成时间: {new Date(report.createdAt).toLocaleString('zh-CN')}
          </div>
        </Card>
      )}
    </div>
  );
}
