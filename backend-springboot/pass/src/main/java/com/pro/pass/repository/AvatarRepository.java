package com.pro.pass.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.pro.pass.entity.Avatar;

public interface AvatarRepository extends JpaRepository<Avatar, Long> {
}
