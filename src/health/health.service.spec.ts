import { ServiceUnavailableException } from '@nestjs/common';
import { HealthRepository } from './health.repository';
import { HealthService } from './health.service';

describe('HealthService', () => {
  it('returns status ok when database ping succeeds', async () => {
    const mockRepo = {
      pingDatabase: jest.fn().mockResolvedValue(true),
    } as unknown as HealthRepository;

    const service = new HealthService(mockRepo);
    const result = await service.check();

    expect(result.status).toBe('ok');
    expect(result.database).toBe('up');
    expect(typeof result.timestamp).toBe('string');
  });

  it('throws ServiceUnavailableException when database ping fails', async () => {
    const mockRepo = {
      pingDatabase: jest.fn().mockRejectedValue(new Error('Connection refused')),
    } as unknown as HealthRepository;

    const service = new HealthService(mockRepo);
    await expect(service.check()).rejects.toThrow(ServiceUnavailableException);
  });
});
