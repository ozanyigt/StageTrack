import { Alert, Badge, Card, Empty, Flex, Space, Statistic, Tag, Typography, theme } from 'antd';
import { useTranslation } from 'react-i18next';
import { useDraftJob } from '../draft/useDraftJob';
import { ProcessorOptions, useProcessorDevices } from './LedProcessorPicker';

/**
 * Processor and extender choice. The server works out every combination that can drive a screen; this is where
 * the user picks one per screen, and the job total follows that pick — which is also what the transfer to a job
 * plans, so what is chosen here is what gets reserved and quoted.
 *
 * It sits inside the LED design screen rather than on a page of its own: picking a processor is part of
 * designing the wall, and a wall that cannot be driven is something the designer needs to see while changing it,
 * not on a screen they might never open.
 */
export function LedProcessorPage({ hideTitle = false }: { hideTitle?: boolean } = {}) {
  const { t } = useTranslation();
  const { token } = theme.useToken();
  const { job, walls, nameOf, evaluation, update } = useDraftJob();
  const devices = useProcessorDevices();

  const result = evaluation.data;
  const label = (id?: string | null) => (id ? devices.get(id)?.code ?? id : null);

  if (job.screens.length === 0) {
    return (
      <>
        {!hideTitle && <Typography.Title level={3} style={{ marginTop: 0 }}>{t('led.processorTitle')}</Typography.Title>}
        <Card><Empty description={t('led.noScreensForProcessor')} /></Card>
      </>
    );
  }

  return (
    <>
      <div className="page-header">
        <Typography.Title level={3}>{t('led.processorTitle')}</Typography.Title>
        {result?.job.processor && (
          <Space size="large" wrap>
            <Statistic title={t('led.totalPixels')} value={result.job.processor.totalPixels.toLocaleString()} valueStyle={{ fontSize: 18 }} />
            <Statistic title={t('led.processors')} value={result.job.processor.totalProcessors} valueStyle={{ fontSize: 18 }} />
            <Statistic title={t('led.extenders')} value={result.job.processor.totalExtenders} valueStyle={{ fontSize: 18 }} />
          </Space>
        )}
      </div>

      {result?.job.processor.infeasibleScreenCount ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message={t('led.infeasibleScreens', { count: result.job.processor.infeasibleScreenCount })}
          description={t('led.infeasibleHint')}
        />
      ) : null}

      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        {job.screens.map((screen, index) => {
          const evaluated = result?.screens.find((s) => s.id === screen.id);
          const options = evaluated?.processor?.options ?? [];
          const wall = walls[index];

          return (
            <Card
              key={screen.id}
              size="small"
              loading={evaluation.isFetching && !evaluated}
              title={
                <Space>
                  <span>{screen.name ?? nameOf(wall)}</span>
                  {evaluated?.power && (
                    <Typography.Text type="secondary">
                      {evaluated.power.resolutionX} × {evaluated.power.resolutionY} px
                    </Typography.Text>
                  )}
                </Space>
              }
              extra={options.length > 0 && <Badge count={t('led.optionCount', { count: options.length })} color={token.colorFillSecondary} />}
            >
              <ProcessorOptions
                evaluated={evaluated}
                devices={devices}
                hasPanel={!!wall?.panel}
                onSelect={(option) => update(screen.id, { selectedOption: option })}
              />
            </Card>
          );
        })}
      </Space>

      {result?.job.processor && (result.job.processor.processors.length > 0 || result.job.processor.extenders.length > 0) && (
        <Card size="small" title={t('led.jobTotals')} style={{ marginTop: 12 }}>
          <Flex gap={8} wrap>
            {result.job.processor.processors.map((p) => (
              <Tag key={p.id} color="geekblue">{label(p.id)} × {p.count}</Tag>
            ))}
            {result.job.processor.extenders.map((e) => (
              <Tag key={e.id} color="cyan">{label(e.id)} × {e.count}</Tag>
            ))}
          </Flex>
        </Card>
      )}
    </>
  );
}
