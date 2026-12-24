import { CheckCircleFilled } from '@ant-design/icons';
import { Card, Col, Empty, Flex, Progress, Row, Tag, Typography, theme } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { draftApi } from '../../api/endpoints';
import type { ProcessorOptionDto, ScreenEvaluationDto } from '../../api/designTypes';

export interface ProcessorDevice {
  code: string;
  name: string;
  stock: number;
}

/**
 * The processors and extenders the firm owns, by equipment id. Both screens that offer a choice - the design
 * page beside each wall, and the processor page on its own - read the same two queries, so neither can show
 * a device the other does not know.
 */
export function useProcessorDevices() {
  const processors = useQuery({ queryKey: ['led-inventory', 'Processor', undefined], queryFn: () => draftApi.processors() });
  const extenders = useQuery({ queryKey: ['led-inventory', 'Extender', undefined], queryFn: () => draftApi.extenders() });

  return useMemo(() => {
    const map = new Map<string, ProcessorDevice>();
    for (const device of [...(processors.data ?? []), ...(extenders.data ?? [])]) {
      map.set(device.equipmentId, { code: device.code, name: device.name, stock: device.stock });
    }
    return map;
  }, [processors.data, extenders.data]);
}

/**
 * What can drive one screen, as cards to choose from. The server works out every combination; nothing is
 * decided here - the click only says which of them the job should plan, quote and reserve.
 */
export function ProcessorOptions({ evaluated, devices, hasPanel, onSelect }: {
  evaluated?: ScreenEvaluationDto;
  devices: Map<string, ProcessorDevice>;
  hasPanel: boolean;
  onSelect: (index: number) => void;
}) {
  const { t } = useTranslation();
  const { token } = theme.useToken();

  const options = evaluated?.processor?.options ?? [];
  const selectedIndex = evaluated?.processor?.selectedIndex ?? 0;

  if (options.length === 0) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={hasPanel ? t('led.noProcessorOption') : t('led.pickPanelFirst')} />;
  }

  const card = (option: ProcessorOptionDto, index: number) => {
    const selected = index === selectedIndex;
    const processor = devices.get(option.processorId);
    const extender = option.extenderId ? devices.get(option.extenderId) : null;
    const shortProcessors = processor ? processor.stock < option.units : false;
    const shortExtenders = extender && option.extenderUnits > 0 ? extender.stock < option.extenderUnits : false;

    return (
      <Col key={`${option.processorId}-${index}`} xs={24} sm={12} xl={24} xxl={12}>
        <Card
          size="small"
          hoverable
          onClick={() => onSelect(index)}
          style={{
            borderColor: selected ? token.colorPrimary : undefined,
            boxShadow: selected ? `0 0 0 1px ${token.colorPrimary}` : undefined,
          }}
        >
          <Flex justify="space-between" align="start" gap={8}>
            <div style={{ minWidth: 0 }}>
              <Typography.Text strong>{processor?.code ?? option.processorId}</Typography.Text>
              <Typography.Text type="secondary"> × {option.units}</Typography.Text>
              <div>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>{processor?.name}</Typography.Text>
              </div>
              {extender ? (
                <div style={{ marginTop: 4 }}>
                  <Typography.Text>{extender.code}</Typography.Text>
                  <Typography.Text type="secondary"> × {option.extenderUnits}</Typography.Text>
                </div>
              ) : (
                <Tag style={{ marginTop: 6 }}>{t('led.directConnection')}</Tag>
              )}
            </div>
            {selected && <CheckCircleFilled style={{ color: token.colorPrimary, fontSize: 18 }} />}
          </Flex>

          <Progress
            percent={Math.min(100, Math.round(option.utilizationPercent))}
            size="small"
            style={{ marginTop: 8, marginBottom: 0 }}
            format={() => `${option.utilizationPercent.toFixed(0)}%`}
          />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t('led.pixelsUsed', { used: option.pixelsUsed.toLocaleString(), capacity: option.pixelsCapacity.toLocaleString() })}
          </Typography.Text>

          {(shortProcessors || shortExtenders) && (
            <div style={{ marginTop: 6 }}>
              <Tag color="orange">{t('led.notEnoughStock')}</Tag>
            </div>
          )}
        </Card>
      </Col>
    );
  };

  return <Row gutter={[12, 12]}>{options.map(card)}</Row>;
}
