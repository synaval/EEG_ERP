UPDATE `companies`
SET `status` = 'client'
WHERE `external_key` = 'tenant:mota-engil-sn'
  AND `status` <> 'client';
