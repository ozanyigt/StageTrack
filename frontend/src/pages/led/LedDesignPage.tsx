import { DeleteOutlined, ExportOutlined, MinusOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Col, Empty, Flex, Input, InputNumber, Row, Segmented, Select, Space, Statistic, Tag, Typography } from 'antd';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { POWER_MODES, type PowerMode } from '../../api/designTypes';
import { Permissions, useAuth } from '../../auth/AuthContext';
import { DisciplineDesign } from '../draft/DisciplineDesign';
import { DraftToJobModal } from '../draft/DraftToJobModal';
import { useDraftJob } from '../draft/useDraftJob';
import { ProcessorOptions, useProcessorDevices } from './LedProcessorPicker';

const VOLTAGES = [110, 220, 230, 240];

/** A number with a step either side of it, so a wall can be sized without reaching for the keyboard. */
function Stepper({ label, value, step, min, precision, suffix, onChange }: {
  label: string;
  value: number;
  step: number;
  min: number;
  precision?: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  // What a metre field settles on is a whole number of panels, so typing is left alone until the user is done:
  // while editing the field shows what is being typed, and on commit it shows what the wall actually became.
  const [typed, setTyped] = useState<number | null>(null);

  const commit = () => {
    if (typed !== null) {
      onChange(typed);
    }

    setTyped(null);
  };

  return (
    <div>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>{label}</Typography.Text>
      <Space.Compact style={{ display: 'flex', marginTop: 2 }}>
        <Button icon={<MinusOutlined />} aria-label={`${label} −`} onClick={() => onChange(Math.max(min, value - step))} />
        <InputNumber
          value={typed ?? value}
          min={min}
          max={100000}
          step={step}
          precision={precision}
          suffix={suffix}
          style={{ width: '100%', minWidth: 78 }}
          onChange={setTyped}
          onBlur={commit}
          onPressEnter={commit}
        />
        <Button icon={<PlusOutlined />} aria-label={`${label} +`} onClick={() => onChange(value + step)} />
      </Space.Compact>
    </div>
  );
}

/** One of the four figures under a screen: what it comes to, in a word and a number. */
function Fact({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Col xs={12} md={6}>
      <Card size="small" styles={{ body: { padding: '8px 12px' } }}>
        <Typography.Text type="secondary" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.4 }}>{label}</Typography.Text>
        <div><Typography.Text strong style={{ fontSize: 16 }}>{value}</Typography.Text></div>
        {hint && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{hint}</Typography.Text>}
      </Card>
    </Col>
  );
}

/**
 * Screen design: the job's LED walls and what drives them, one row per wall - the wall on the left, the
 * processors that can run it on the right. Every figure is the server's; the browser only asks and draws, so
 * this screen, the loading plan and the transfer to a job can never disagree about what a wall needs.
 *
 * Below the walls sits the video equipment the job carries anyway - switchers, media servers, cable. Nothing
 * there is suggested: a LED wall implies its processors, it does not imply a playback PC.
 */
export function LedDesignPage() {
  const { t } = useTranslation();
  const { can } = useAuth();
  const { job, walls, nameOf, panels, panelById, request, evaluation, add, update, remove, setPower, clear, addLine, updateLine, removeLine } = useDraftJob();
  const [transferOpen, setTransferOpen] = useState(false);
  const devices = useProcessorDevices();

  const result = evaluation.data;
  const panelOptions = (panels.data ?? []).map((p) => ({ value: p.equipmentId, label: `${p.code} · ${p.name}` }));
  const videoLines = job.lines.filter((l) => l.discipline === 'Video');
  const deviceLabel = (id: string) => devices.get(id)?.code ?? id;

  // Arriving from the old Video design door: show the section it was replaced by.
  useEffect(() => {
    if (window.location.hash !== '#video') return;
    const timer = setTimeout(() => document.getElementById('video')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 400);
    return () => clearTimeout(timer);
  }, []);

  const screenRow = (screen: (typeof job.screens)[number], index: number) => {
    const evaluated = result?.screens.find((s) => s.id === screen.id);
    const panel = screen.panelId ? panelById.get(screen.panelId) : undefined;
    const power = evaluated?.power;
    // A metre step is one panel; without a panel the metre fields have nothing to count in and stay shut.
    const panelWidthM = panel ? panel.widthMm / 1000 : 0;
    const panelHeightM = panel ? panel.heightMm / 1000 : 0;

    /** Metres typed by hand become the nearest whole number of panels, and the field settles on what that is. */
    const toPanels = (metres: number, panelSize: number) => Math.max(1, Math.round(metres / panelSize));

    return (
      <Row key={screen.id} gutter={[12, 12]} style={{ marginBottom: 12 }}>
        <Col xs={24} xl={14}>
          <Card
            size="small"
            title={
              <Input
                variant="borderless"
                value={screen.name ?? nameOf(walls[index])}
                onChange={(e) => update(screen.id, { name: e.target.value || null })}
                style={{ fontWeight: 600, paddingInline: 0 }}
              />
            }
            extra={<Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => remove(screen.id)} aria-label={t('common.delete')} />}
          >
            <Select
              showSearch
              optionFilterProp="label"
              style={{ width: '100%', marginBottom: 12 }}
              placeholder={t('led.pickPanel')}
              value={screen.panelId ?? undefined}
              loading={panels.isFetching}
              options={panelOptions}
              onChange={(v) => update(screen.id, { panelId: v })}
            />

            <Row gutter={[8, 8]}>
              <Col xs={12} md={6}>
                <Stepper
                  label={t('led.widthPanels')}
                  value={screen.widthPanels}
                  step={1}
                  min={1}
                  onChange={(v) => update(screen.id, { widthPanels: Math.max(1, Math.round(v)) })}
                />
              </Col>
              <Col xs={12} md={6}>
                <Stepper
                  label={t('led.heightPanels')}
                  value={screen.heightPanels}
                  step={1}
                  min={1}
                  onChange={(v) => update(screen.id, { heightPanels: Math.max(1, Math.round(v)) })}
                />
              </Col>
              <Col xs={12} md={6}>
                <Stepper
                  label={t('led.widthM')}
                  value={Number((screen.widthPanels * panelWidthM).toFixed(2))}
                  step={panelWidthM || 0.5}
                  min={panelWidthM || 0.5}
                  precision={2}
                  suffix="m"
                  onChange={(v) => panelWidthM && update(screen.id, { widthPanels: toPanels(v, panelWidthM) })}
                />
              </Col>
              <Col xs={12} md={6}>
                <Stepper
                  label={t('led.heightM')}
                  value={Number((screen.heightPanels * panelHeightM).toFixed(2))}
                  step={panelHeightM || 0.5}
                  min={panelHeightM || 0.5}
                  precision={2}
                  suffix="m"
                  onChange={(v) => panelHeightM && update(screen.id, { heightPanels: toPanels(v, panelHeightM) })}
                />
              </Col>
            </Row>

            <Row gutter={[8, 8]} style={{ marginTop: 12 }}>
              <Fact
                label={t('led.panelCountShort')}
                value={String(power?.panelCount ?? screen.widthPanels * screen.heightPanels)}
                hint={`${screen.widthPanels} × ${screen.heightPanels}`}
              />
              <Fact
                label={t('led.area')}
                value={power ? `${power.areaM2.toFixed(1)} m²` : '—'}
                hint={power ? `${(power.widthMm / 1000).toFixed(2)} × ${(power.heightMm / 1000).toFixed(2)} m` : undefined}
              />
              <Fact label={t('led.resolution')} value={power ? `${power.resolutionX} × ${power.resolutionY}` : '—'} hint="px" />
              <Fact
                label={t('led.weight')}
                value={power && power.totalWeightKg > 0 ? `${Math.round(power.totalWeightKg)} kg` : t('led.noWeight')}
              />
            </Row>

            {power?.wattMissing && <Alert type="warning" showIcon style={{ marginTop: 12 }} message={t('led.wattMissingWarning')} />}
            {evaluated && !evaluated.panelFound && <Alert type="error" showIcon style={{ marginTop: 12 }} message={t('led.panelNotFound')} />}
          </Card>
        </Col>

        <Col xs={24} xl={10}>
          <Card size="small" title={t('led.processorTitle')} loading={evaluation.isFetching && !evaluated}>
            <ProcessorOptions
              evaluated={evaluated}
              devices={devices}
              hasPanel={!!panel}
              onSelect={(option) => update(screen.id, { selectedOption: option })}
            />
          </Card>
        </Col>
      </Row>
    );
  };

  return (
    <>
      <div className="page-header">
        <Typography.Title level={3}>{t('led.designTitle')}</Typography.Title>
        <Space wrap>
          {job.screens.length > 0 && <Button onClick={clear}>{t('led.clearJob')}</Button>}
          {can(Permissions.DesignQuote) && (
            <Button icon={<ExportOutlined />} disabled={job.screens.length === 0 && videoLines.length === 0} onClick={() => setTransferOpen(true)}>
              {t('led.transferToJob')}
            </Button>
          )}
        </Space>
      </div>

      <Card size="small" style={{ marginBottom: 12 }}>
        <Flex gap={16} wrap align="center">
          <Space>
            <Typography.Text type="secondary">{t('led.voltage')}</Typography.Text>
            <Select
              value={job.voltage}
              style={{ width: 110 }}
              onChange={(v) => setPower(v, job.mode)}
              options={VOLTAGES.map((v) => ({ value: v, label: `${v} V` }))}
            />
          </Space>
          <Segmented
            value={job.mode}
            onChange={(v) => setPower(job.voltage, v as PowerMode)}
            options={POWER_MODES.map((m) => ({ value: m, label: t(`enums.powerMode.${m}`) }))}
          />
          {result?.job.power && (
            <Space size="large" wrap style={{ marginInlineStart: 'auto' }}>
              <Statistic title={t('led.totalWatt')} value={Math.round(result.job.power.totalPowerMaxW)} suffix="W" valueStyle={{ fontSize: 18 }} />
              <Statistic title={t('led.circuits')} value={result.job.power.totalCircuits} valueStyle={{ fontSize: 18 }} />
              <Statistic title={t('led.socapex')} value={result.job.power.totalSocapex} valueStyle={{ fontSize: 18 }} />
              <Statistic title={t('led.perPhase')} value={result.job.power.perPhaseMaxA.toFixed(1)} suffix="A" valueStyle={{ fontSize: 18 }} />
            </Space>
          )}
        </Flex>
      </Card>

      {panels.data?.length === 0 && (
        <Alert type="info" showIcon style={{ marginBottom: 12 }} message={t('led.noPanelsYet')} description={t('led.noPanelsHint')} />
      )}

      {result?.job.processor.infeasibleScreenCount ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message={t('led.infeasibleScreens', { count: result.job.processor.infeasibleScreenCount })}
          description={t('led.infeasibleHint')}
        />
      ) : null}

      {job.screens.length === 0 ? (
        <Card><Empty description={t('led.noScreens')} /></Card>
      ) : (
        job.screens.map(screenRow)
      )}

      <Button type="primary" icon={<PlusOutlined />} onClick={add} style={{ marginTop: job.screens.length === 0 ? 12 : 0 }}>
        {t('led.addScreen')}
      </Button>

      {/* The job's other video gear. Nothing here is worked out for the user: what plays the content and what
          it is cabled with is the designer's call, so the list starts empty and stays as it is left. */}
      <Card
        id="video"
        size="small"
        style={{ marginTop: 16 }}
        title={t('led.videoEquipment')}
        extra={<Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('led.videoEquipmentHint')}</Typography.Text>}
      >
        <DisciplineDesign
          discipline="Video"
          lines={videoLines}
          onAdd={() => addLine('Video')}
          onChange={updateLine}
          onRemove={removeLine}
        />
      </Card>

      <Card size="small" title={t('led.jobTotals')} style={{ marginTop: 16 }}>
        {job.screens.length === 0 && videoLines.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('led.nothingInJob')} />
        ) : (
          <Flex vertical gap={12}>
            {job.screens.length > 0 && (
              <div>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('led.panels')}</Typography.Text>
                <Flex vertical gap={2} style={{ marginTop: 4 }}>
                  {job.screens.map((screen, index) => {
                    const evaluated = result?.screens.find((s) => s.id === screen.id);
                    const panel = screen.panelId ? panelById.get(screen.panelId) : undefined;
                    return (
                      <Flex key={screen.id} justify="space-between" gap={12}>
                        <Typography.Text>
                          {screen.name ?? nameOf(walls[index])}
                          {panel && <Typography.Text type="secondary"> · {panel.code}</Typography.Text>}
                        </Typography.Text>
                        <Typography.Text strong>
                          {t('led.panelCount', { count: evaluated?.power?.panelCount ?? screen.widthPanels * screen.heightPanels })}
                        </Typography.Text>
                      </Flex>
                    );
                  })}
                  <Flex justify="space-between" gap={12} style={{ borderTop: '1px solid rgba(128,128,128,0.2)', paddingTop: 4 }}>
                    <Typography.Text type="secondary">{t('led.totalPanels')}</Typography.Text>
                    <Typography.Text strong>
                      {t('led.panelCount', {
                        count: job.screens.reduce((sum, s) => {
                          const evaluated = result?.screens.find((x) => x.id === s.id);
                          return sum + (evaluated?.power?.panelCount ?? s.widthPanels * s.heightPanels);
                        }, 0),
                      })}
                    </Typography.Text>
                  </Flex>
                </Flex>
              </div>
            )}

            {result?.job.processor && (result.job.processor.processors.length > 0 || result.job.processor.extenders.length > 0) && (
              <div>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('led.processorsAndExtenders')}</Typography.Text>
                <Flex gap={8} wrap style={{ marginTop: 4 }}>
                  {result.job.processor.processors.map((p) => (
                    <Tag key={p.id} color="geekblue">{deviceLabel(p.id)} × {p.count}</Tag>
                  ))}
                  {result.job.processor.extenders.map((e) => (
                    <Tag key={e.id} color="cyan">{deviceLabel(e.id)} × {e.count}</Tag>
                  ))}
                </Flex>
              </div>
            )}

            {videoLines.length > 0 && (
              <div>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('led.videoEquipment')}</Typography.Text>
                <Flex vertical gap={2} style={{ marginTop: 4 }}>
                  {videoLines.map((line) => (
                    <Flex key={line.id} justify="space-between" gap={12}>
                      <Typography.Text>{line.name}</Typography.Text>
                      <Typography.Text strong>{t('led.units', { count: line.count })}</Typography.Text>
                    </Flex>
                  ))}
                </Flex>
              </div>
            )}

            {result?.job.processor && (
              <Space size="large" wrap style={{ borderTop: '1px solid rgba(128,128,128,0.2)', paddingTop: 12 }}>
                <Statistic title={t('led.totalPixels')} value={result.job.processor.totalPixels.toLocaleString()} valueStyle={{ fontSize: 18 }} />
                <Statistic title={t('led.processors')} value={result.job.processor.totalProcessors} valueStyle={{ fontSize: 18 }} />
                <Statistic title={t('led.extenders')} value={result.job.processor.totalExtenders} valueStyle={{ fontSize: 18 }} />
              </Space>
            )}
          </Flex>
        )}
      </Card>

      <DraftToJobModal open={transferOpen} screens={request.screens} evaluation={result} onClose={() => setTransferOpen(false)} />
    </>
  );
}
