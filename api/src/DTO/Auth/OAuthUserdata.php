<?php

namespace App\DTO\Auth;

use League\OAuth2\Client\Provider\ResourceOwnerInterface;

class OAuthUserdata implements ResourceOwnerInterface
{
    private string $id = '';
    private ?string $email = null;
    private ?string $name = null;
    private ?string $avatarUrl = null;
    private array $data = [];

    public function fromResourceOwner(ResourceOwnerInterface $owner): self
    {
        $data = $owner->toArray();

        $emailCandidates = [
            method_exists($owner, 'getEmail') ? $owner->getEmail() : null,
            method_exists($owner, 'getUpn') ? $owner->getUpn() : null,
            method_exists($owner, 'getPreferredUsername') ? $owner->getPreferredUsername() : null,
            $data['email'] ?? null,
            $data['mail'] ?? null,
            $data['upn'] ?? null,
            $data['preferred_username'] ?? null,
            $data['userPrincipalName'] ?? null,
        ];

        $email = $this->firstValidEmail($emailCandidates);

        $name = null;
        if (method_exists($owner, 'getName') && is_string($owner->getName()) && trim($owner->getName()) !== '') {
            $name = trim($owner->getName());
        } elseif (isset($data['name']) && is_string($data['name']) && trim($data['name']) !== '') {
            $name = trim($data['name']);
        } elseif (isset($data['displayName']) && is_string($data['displayName']) && trim($data['displayName']) !== '') {
            $name = trim($data['displayName']);
        } else {
            $composed = trim(
                (is_string($data['given_name'] ?? null) ? $data['given_name'] : '')
                . ' '
                . (is_string($data['family_name'] ?? null) ? $data['family_name'] : ''),
            );
            if ($composed !== '') {
                $name = $composed;
            }
        }

        $avatarUrl = null;
        if (method_exists($owner, 'getAvatar') && is_string($owner->getAvatar())) {
            $avatarUrl = $owner->getAvatar();
        } elseif (isset($data['picture']) && is_string($data['picture'])) {
            $avatarUrl = $data['picture'];
        } elseif (isset($data['avatar_url']) && is_string($data['avatar_url'])) {
            $avatarUrl = $data['avatar_url'];
        }

        $rawId = $owner->getId() ?? $data['oid'] ?? $data['sub'] ?? '';

        $this->id = trim((string) $rawId);
        $this->email = $email;
        $this->name = $name;
        $this->avatarUrl = $avatarUrl;
        $this->data = $data;

        return $this;
    }

    #[\NoDiscard('The returned cloned OAuthUserdata instance must be used.')]
    public function withFallbackProfile(?string $email, ?string $name = null, ?string $id = null): self
    {
        $updates = [];

        if ($this->email === null && $email !== null) {
            $updates['email'] = $this->firstValidEmail([$email]);
        }

        if ($this->name === null && $name !== null && trim($name) !== '') {
            $updates['name'] = trim($name);
        }

        if ($this->id === '' && $id !== null && trim($id) !== '') {
            $updates['id'] = trim($id);
        }

        return clone($this, $updates);
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getEmail(): ?string
    {
        return $this->email;
    }

    public function getName(): ?string
    {
        return $this->name;
    }

    public function getAvatarUrl(): ?string
    {
        return $this->avatarUrl;
    }

    public function toArray(): array
    {
        return $this->data;
    }

    /**
     * @param list<mixed> $candidates
     */
    private function firstValidEmail(array $candidates): ?string
    {
        foreach ($candidates as $candidate) {
            if (!is_string($candidate)) {
                continue;
            }

            $trimmed = trim($candidate);
            if ($trimmed !== '' && filter_var($trimmed, FILTER_VALIDATE_EMAIL) !== false) {
                return $trimmed;
            }
        }

        return null;
    }
}
